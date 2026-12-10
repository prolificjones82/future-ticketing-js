import assert from 'node:assert/strict';
import test from 'node:test';
import { OrderCreating } from '../dist/Orders/OrderCreating.js';

process.env.FUTURE_TICKETING_BASE_URL = 'https://external.futureticketing.ie';
process.env.FUTURE_TICKETING_VERSION = 'v1';
process.env.FUTURE_TICKETING_TIMEZONE = 'Europe/Dublin';

const BASE = 'https://external.futureticketing.ie/v1/private/order/';

async function withFetch(responseJson, run) {
    const originalFetch = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, options) => {
        calls.push({
            url: String(url),
            method: options.method,
            body: options.body === undefined ? undefined : JSON.parse(options.body),
        });
        return new Response(JSON.stringify(responseJson));
    };
    try {
        return await run(calls);
    } finally {
        globalThis.fetch = originalFetch;
    }
}

function createOrders(config) {
    const orders = new OrderCreating(config);
    orders.generateAuthHeaders = async () => {};
    return orders;
}

const newOrder = {
    user_id: 0,
    status_id: 1,
    order_date_time: new Date(Date.UTC(2026, 6, 18, 12, 4)),
    order_email: 'jim@example.test',
    currency: 'EUR',
    delivery_id: 1,
    site_id: 1,
    payment_method_id: 1,
    user_order_detail: [{ event_id: 1956, product_id: 1035, product_price: 5, quantity: 1 }],
};

const addResponse = [
    {
        added: 'order',
        id: 21586,
        order_uuid: '6255c9e1-43ad-4445-9471-0561f067b5a6',
        order_detail: [
            {
                event_id: 1956,
                event_date: '2026-08-01 19:00:00',
                product_id: 1035,
                ticket_quantity: '1',
                ticket_price: '5.00',
                ticket_vat: 0,
                order_detail_id: 40369,
            },
        ],
        ticket: [
            {
                barcode_ean13: '4614161207701',
                scans_available: '1',
                event_id: 1956,
                product_id: 1035,
            },
        ],
        payment_provider_id: '310270115125433',
        download_link: '',
        seat_reservation_token: '',
    },
];

test('add wraps the order, formats its date and converts the result in its currency', async () => {
    await withFetch(addResponse, async (calls) => {
        const result = await createOrders().add(newOrder);

        assert.equal(calls[0].url, `${BASE}add`);
        assert.equal(calls[0].method, 'POST');
        assert.deepEqual(calls[0].body, {
            order: [{ ...newOrder, order_date_time: '2026-07-18 13:04' }],
        });

        assert.equal(result.id, 21586);
        assert.equal(
            result.order_detail[0].ticket_price.format(),
            '€5.00',
            'the order is EUR, the config GBP',
        );
        assert.equal(result.order_detail[0].ticket_quantity, 1);
        assert.ok(result.order_detail[0].event_date instanceof Date);
        assert.equal(result.ticket[0].scans_available, 1);
    });
});

test('add rejects an invalid currency before calling the API', async () => {
    await withFetch(addResponse, async (calls) => {
        await assert.rejects(createOrders().add({ ...newOrder, currency: 'EURO' }), RangeError);
        assert.equal(calls.length, 0);
    });
});

test('update wraps the changes and returns the updated order id', async () => {
    for (const response of [
        [{ updated: 'order/update', id: '21586' }],
        { data: [{ updated: 'order/update', id: 21586 }] },
    ]) {
        await withFetch(response, async (calls) => {
            const result = await createOrders().update(21586, {
                address1: 'New address',
                user_order_detail: [{ id: 46666, delete: 'Yes' }],
            });

            assert.equal(calls[0].url, `${BASE}update/21586`);
            assert.equal(calls[0].method, 'POST');
            assert.deepEqual(calls[0].body, {
                order: [
                    { address1: 'New address', user_order_detail: [{ id: 46666, delete: 'Yes' }] },
                ],
            });
            assert.deepEqual(result, { updated: 'order/update', id: 21586 });
        });
    }
});

test('the cart methods send the detail lines to the cart endpoint', async () => {
    const uuid = '6c39a3d3-413d-4f78-9fe3-f77d13622370';
    const cartResponse = [
        { 'detail inserted': 'order', action: 'add' },
        { add: 'order', id: '6689', order_uuid: uuid, order_token: 'TOKEN' },
    ];

    await withFetch(cartResponse, async (calls) => {
        const orders = createOrders();
        assert.deepEqual(
            await orders.addToCart(uuid, [
                { event_id: 5, product_id: 2, quantity: 1, product_price: 5 },
            ]),
            cartResponse,
        );
        await orders.updateCart(uuid, [{ id: 3044, event_id: 5, product_id: 1, quantity: 2 }]);
        await orders.removeFromCart(uuid, 3047);

        assert.deepEqual(
            calls.map(({ url, method }) => [url, method]),
            [
                [`${BASE}cart/${uuid}`, 'POST'],
                [`${BASE}cart/${uuid}`, 'PATCH'],
                [`${BASE}cart/${uuid}`, 'DELETE'],
            ],
        );
        assert.deepEqual(calls[0].body, {
            order: {
                user_order_detail: [{ event_id: 5, product_id: 2, quantity: 1, product_price: 5 }],
            },
        });
        assert.deepEqual(calls[1].body, {
            order: { user_order_detail: [{ id: 3044, event_id: 5, product_id: 1, quantity: 2 }] },
        });
        assert.deepEqual(calls[2].body, { order: { user_order_detail: [{ id: 3047 }] } });
    });
});

test('updateHandlingFee keeps the whole response, including its data key', async () => {
    await withFetch(
        {
            result: 'updated',
            data: { delivery_id: 6, quantity: 1 },
            delivery: {
                id: 6,
                type: 'product',
                amount: 1.5,
                vat: 0,
                qty: 1,
                full_amount: 1.5,
                eticket_send: false,
            },
        },
        async (calls) => {
            const result = await createOrders().updateHandlingFee(6689, {
                delivery_id: 6,
                quantity: 1,
            });

            assert.equal(calls[0].url, `${BASE}updatehandling/6689`);
            assert.equal(calls[0].method, 'POST');
            assert.deepEqual(calls[0].body, { delivery_id: 6, quantity: 1 });
            assert.equal(result.result, 'updated');
            assert.deepEqual(result.data, { delivery_id: 6, quantity: 1 });
            assert.equal(result.delivery.full_amount.format(), '£1.50');
        },
    );
});

test('updatePaymentStatus wraps the status and converts the tickets', async () => {
    for (const response of [
        {
            updated: 'order',
            id: '21579',
            ticket: [
                {
                    barcode_ean13: '461100156550',
                    event_id: '1956',
                    product_id: '1035',
                    send_eticket: '1',
                },
            ],
        },
        [
            {
                updated: 'order',
                id: '21579',
                ticket: [],
                PaymentIntentKey: 'pi_1',
                PaymentIntentAmount: 41000,
            },
        ],
    ]) {
        await withFetch(response, async (calls) => {
            const result = await createOrders().updatePaymentStatus('21579', {
                status_id: 4,
                payment_method_id: 1,
                send_email: 1,
            });

            assert.equal(calls[0].url, `${BASE}updatepaymentstatus/21579`);
            assert.equal(calls[0].method, 'POST');
            assert.deepEqual(calls[0].body, {
                order: [{ status_id: 4, payment_method_id: 1, send_email: 1 }],
            });
            assert.equal(result.id, 21579);
            assert.ok(Array.isArray(result.ticket));
        });
    }
});

test('invalid path values throw before calling the API', async () => {
    const orders = createOrders();
    await withFetch({}, async (calls) => {
        await assert.rejects(orders.update('..', {}), /Invalid orderId/);
        await assert.rejects(orders.addToCart('..', []), /Invalid orderUuid/);
        await assert.rejects(orders.removeFromCart('', 1), /Invalid orderUuid/);
        await assert.rejects(
            orders.updateHandlingFee('1/2', { delivery_id: 1, quantity: 1 }),
            /Invalid orderId/,
        );
        await assert.rejects(orders.updatePaymentStatus('x', { status_id: 4 }), /Invalid orderId/);
        assert.equal(calls.length, 0);
    });
});
