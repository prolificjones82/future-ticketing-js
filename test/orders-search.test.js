import assert from 'node:assert/strict';
import test from 'node:test';
import { OrderSearch } from '../dist/Orders/OrderSearch.js';
import { Money } from '../dist/Types/Money.js';

process.env.FUTURE_TICKETING_BASE_URL = 'https://external.futureticketing.ie';
process.env.FUTURE_TICKETING_VERSION = 'v1';
process.env.FUTURE_TICKETING_TIMEZONE = 'Europe/Dublin';

const BASE = 'https://external.futureticketing.ie/v1/';

const apiOrder = {
    id: '1',
    status: 'Email Sent',
    order_date: '2018-03-05 13:23:15',
    email: 'joe@example.test',
    order_amount: '55.50',
    terms_accepted: '1',
    detail: [
        {
            id: '223',
            event_id: '1',
            event_date: '2018-04-25 00:00:00',
            product_id: '1',
            quantity: '1',
            product_price: '5.50',
            product_vat: '0.00',
            send_eticket: '1',
        },
    ],
};

const page = (data) => ({ data, currentpage: 1, limit: '20', total: String(data.length) });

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

function createSearch(config) {
    const search = new OrderSearch(config);
    search.generateAuthHeaders = async () => {};
    return search;
}

test('search posts the params to the paged search path and converts the orders', async () => {
    await withFetch(page([apiOrder]), async (calls) => {
        const result = await createSearch().search({
            email: 'joe@example.test',
            start_date: new Date(Date.UTC(2026, 9, 1, 23, 30)),
        });

        assert.equal(calls[0].url, `${BASE}private/order/search/1/20/id`);
        assert.equal(calls[0].method, 'post');
        assert.deepEqual(JSON.parse(calls[0].body), {
            email: 'joe@example.test',
            start_date: '2026-10-02',
        });

        assert.equal(result.currentpage, 1);
        assert.equal(result.limit, 20);
        assert.equal(result.total, 1);
        const [order] = result.data;
        assert.equal(order.id, 1);
        assert.ok(order.order_amount instanceof Money);
        assert.equal(order.order_amount.format(), '£55.50');
        assert.equal(order.terms_accepted, true);
        assert.equal(order.detail[0].product_price.format(), '£5.50');
        assert.ok(order.order_date instanceof Date);
    });
});

test('search sends page, limit, order and dir in the path', async () => {
    await withFetch(page([]), async (calls) => {
        await createSearch().search({ after_id: 0 }, 2, 500, 'second_name', 'desc');
        assert.equal(calls[0].url, `${BASE}private/order/search/2/500/second_name/desc`);
        assert.deepEqual(JSON.parse(calls[0].body), { after_id: 0 });
    });
});

test('byId returns the single order', async () => {
    await withFetch(page([apiOrder]), async (calls) => {
        const order = await createSearch().byId(1);
        assert.equal(calls[0].url, `${BASE}private/order/search/id/1`);
        assert.equal(calls[0].method, 'get');
        assert.equal(calls[0].body, undefined);
        assert.equal(order.id, 1);
        assert.equal(order.order_amount.format(), '£55.50');
    });
});

test('byId throws when no order is returned', async () => {
    await withFetch(page([]), async () => {
        await assert.rejects(createSearch().byId('1'), {
            message: 'Future Ticketing API returned no result',
        });
    });
});

test('byEmail, byEvent, byProduct and byDate call their search paths', async () => {
    const search = createSearch();
    for (const [call, path] of [
        [() => search.byEmail('joe+tickets@example.test'), 'email/joe%2Btickets%40example.test'],
        [() => search.byEvent(12), 'event/12'],
        [() => search.byProduct('34'), 'product/34'],
        [
            () =>
                search.byDate(
                    new Date(Date.UTC(2026, 9, 1, 23, 30)),
                    new Date(Date.UTC(2026, 9, 31, 12)),
                ),
            'date/2026-10-02/2026-10-31',
        ],
    ]) {
        await withFetch(page([apiOrder]), async (calls) => {
            const result = await call();
            assert.equal(calls[0].url, `${BASE}private/order/search/${path}`);
            assert.equal(calls[0].method, 'get');
            assert.equal(result.total, 1);
            assert.equal(result.data[0].order_amount.format(), '£55.50');
        });
    }
});

test('summary posts the params and converts the summaries', async () => {
    await withFetch(
        page([
            {
                id: '12345',
                order_date: '2023-07-26 12:02:24',
                order_amount: '24.60',
                detail: [],
                ticket_count: '1',
            },
        ]),
        async (calls) => {
            const result = await createSearch().summary({ order_id: 12345, all_orders: 1 });
            assert.equal(calls[0].url, `${BASE}private/order/search/summary`);
            assert.equal(calls[0].method, 'post');
            assert.deepEqual(JSON.parse(calls[0].body), { order_id: 12345, all_orders: 1 });
            assert.equal(result.data[0].id, 12345);
            assert.equal(result.data[0].order_amount.format(), '£24.60');
            assert.equal(result.data[0].ticket_count, 1);
        },
    );
});

test('money uses the configured currency', async () => {
    await withFetch(page([apiOrder]), async () => {
        const order = await createSearch({ currency: 'EUR' }).byId(1);
        assert.equal(order.order_amount.format(), '€55.50');
    });
});

test('invalid path values and a missing time zone throw before calling the API', async () => {
    const search = createSearch();
    await withFetch(page([]), async (calls) => {
        await assert.rejects(search.byId('../1'), /Invalid orderId/);
        await assert.rejects(search.byEvent('1?x'), /Invalid eventId/);
        await assert.rejects(search.byProduct(''), /Invalid productId/);
        await assert.rejects(search.byEmail('..'), /Invalid email/);
        await assert.rejects(search.search({}, 0.5), /Invalid page/);
        await assert.rejects(search.search({}, 1, 20, '..'), /Invalid order/);
        await assert.rejects(createSearch({ timeZone: 'Not/AZone' }).byId(1), RangeError);
        assert.equal(calls.length, 0);
    });
});
