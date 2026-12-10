import assert from 'node:assert/strict';
import test from 'node:test';
import { OrderRenewals } from '../dist/Orders/OrderRenewals.js';

process.env.FUTURE_TICKETING_BASE_URL = 'https://external.futureticketing.ie';
process.env.FUTURE_TICKETING_VERSION = 'v1';
process.env.FUTURE_TICKETING_TIMEZONE = 'Europe/Dublin';

const BASE = 'https://external.futureticketing.ie/v1/private/order/';

const apiPreviousOrder = {
    id: '54',
    user_id: '77',
    status_id: '7',
    order_amount: '8.00',
    order_date_time: '2016-12-14 12:45:18',
    order_email: 'test@email.com',
    accept_terms: '1',
    currency: 'EUR',
};

async function withFetch(responseJson, run) {
    const originalFetch = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, options) => {
        calls.push({ url: String(url), method: options.method, body: options.body });
        return new Response(JSON.stringify(responseJson));
    };
    try {
        return await run(calls);
    } finally {
        globalThis.fetch = originalFetch;
    }
}

function createRenewals() {
    const renewals = new OrderRenewals();
    renewals.generateAuthHeaders = async () => {};
    return renewals;
}

const page = { data: [apiPreviousOrder], currentpage: 1, limit: '20', total: '1' };

test('previous lists previous orders for an email, in their own currency', async () => {
    await withFetch(page, async (calls) => {
        const result = await createRenewals().previous('test@email.com');

        assert.equal(calls[0].url, `${BASE}previous/test%40email.com/1/20/id`);
        assert.equal(calls[0].method, 'get');
        assert.equal(result.total, 1);
        const [order] = result.data;
        assert.equal(order.id, 54);
        assert.equal(order.user_id, 77);
        assert.equal(order.order_amount.format(), '€8.00');
        assert.equal(order.accept_terms, true);
        assert.ok(order.order_date_time instanceof Date);
    });
});

test('previous sends page, limit and order', async () => {
    await withFetch(page, async (calls) => {
        await createRenewals().previous('test@email.com', 2, 50, 'order_date_time');
        assert.equal(calls[0].url, `${BASE}previous/test%40email.com/2/50/order_date_time`);
    });
});

test('previousByEvent lists previous orders for an email and event', async () => {
    await withFetch(page, async (calls) => {
        const result = await createRenewals().previousByEvent('test@email.com', 123);
        assert.equal(calls[0].url, `${BASE}previousevent/test%40email.com/123/1/20/id`);
        assert.equal(result.data[0].order_amount.format(), '€8.00');
    });
});

test('renewKey returns the embed code key', async () => {
    await withFetch({ data: '0asd3as7-bf21-34as-r434-2asd34rasd' }, async (calls) => {
        assert.equal(
            await createRenewals().renewKey('test@email.com'),
            '0asd3as7-bf21-34as-r434-2asd34rasd',
        );
        assert.equal(calls[0].url, `${BASE}renew/test%40email.com`);
        assert.equal(calls[0].method, 'get');
    });
});

test('renewKeyByEvent returns the key, optionally forcing the checkout', async () => {
    await withFetch({ data: 'key' }, async (calls) => {
        const renewals = createRenewals();
        assert.equal(await renewals.renewKeyByEvent('test@email.com', 123), 'key');
        assert.equal(await renewals.renewKeyByEvent('test@email.com', '123', true), 'key');
        assert.equal(calls[0].url, `${BASE}renewevent/test%40email.com/123`);
        assert.equal(calls[1].url, `${BASE}renewevent/test%40email.com/123/1`);
    });
});

test('invalid path values throw before calling the API', async () => {
    const renewals = createRenewals();
    await withFetch(page, async (calls) => {
        await assert.rejects(renewals.previous(''), /Invalid email/);
        await assert.rejects(renewals.previous('a@b.test', -1), /Invalid page/);
        await assert.rejects(renewals.previousByEvent('a@b.test', '..'), /Invalid eventId/);
        await assert.rejects(renewals.renewKey('.'), /Invalid email/);
        await assert.rejects(renewals.renewKeyByEvent('a@b.test', 'x'), /Invalid eventId/);
        assert.equal(calls.length, 0);
    });
});
