import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { Order } from '../dist/Orders/Order.js';
import { OrderCreating } from '../dist/Orders/OrderCreating.js';
import { OrderRenewals } from '../dist/Orders/OrderRenewals.js';
import { OrderSearch } from '../dist/Orders/OrderSearch.js';
import { PrivateClient } from '../dist/Client/PrivateClient.js';

const config = {
    baseUrl: 'https://orders.example.test',
    version: 'v1',
    apiKey: 'order-key',
    privateKey: 'order-secret',
    timeZone: 'UTC',
};

beforeEach(() => {
    PrivateClient.clearTokenCache();
});

test('Order groups the renewals, create and search classes', () => {
    const order = new Order(config);
    assert.ok(order.renewals instanceof OrderRenewals);
    assert.ok(order.create instanceof OrderCreating);
    assert.ok(order.search instanceof OrderSearch);
});

test('the grouped classes share the config and one access token', async () => {
    const originalFetch = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, options) => {
        const { pathname } = new URL(String(url));
        calls.push({ pathname, authorization: new Headers(options.headers).get('Authorization') });

        if (pathname.startsWith('/oauth/token/')) {
            return new Response(
                JSON.stringify({
                    token: 'order-token',
                    expire: new Date(Date.now() + 3_600_000).toISOString(),
                }),
            );
        }
        if (pathname.startsWith('/v1/private/order/search/id/')) {
            return new Response(
                JSON.stringify({
                    data: [{ id: '1', order_amount: '1.00', order_date: null, detail: [] }],
                    currentpage: 1,
                    limit: 20,
                    total: 1,
                }),
            );
        }
        if (pathname.startsWith('/v1/private/order/renew/')) {
            return new Response(JSON.stringify({ data: 'renew-key' }));
        }
        return new Response(JSON.stringify([{ updated: 'order/update', id: '1' }]));
    };

    try {
        const order = new Order(config);
        assert.equal((await order.search.byId(1)).id, 1);
        assert.equal(await order.renewals.renewKey('a@b.test'), 'renew-key');
        assert.deepEqual(await order.create.update(1, { address1: 'x' }), {
            updated: 'order/update',
            id: 1,
        });
    } finally {
        globalThis.fetch = originalFetch;
    }

    assert.equal(calls.filter(({ pathname }) => pathname.startsWith('/oauth/token/')).length, 1);
    for (const call of calls.filter(({ pathname }) => pathname.startsWith('/v1/'))) {
        assert.equal(call.authorization, 'Bearer order-token');
    }
});
