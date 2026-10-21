import assert from 'node:assert/strict';
import test from 'node:test';
import { Events } from '../dist/Events/Events.js';
import { Money } from '../dist/Types/Money.js';

process.env.FUTURE_TICKETING_BASE_URL = 'https://external.futureticketing.ie';
process.env.FUTURE_TICKETING_VERSION = 'v1';

test('event money fields are instantiated as GBP Money values', async () => {
    const events = new Events();
    events.generateAuthHeaders = () => {};

    const event = {
        id: 1,
        internal_id: null,
        name: 'Example Event',
        description: 'An example event',
        datetime: '2026-10-20 19:00:00',
        featured: false,
        discount: '1.50',
        open_sales_datetime: '2026-10-01 00:00:00',
        close_sales_datetime: '2026-10-19 23:59:59',
        close_postage_datetime: '2026-10-18 12:00:00',
        prebook_start_datetime: '2026-10-01 00:00:00',
        prebook_end_datetime: '2026-10-10 23:59:59',
        prebook_fee: 2,
        prebook_expiry_datetime: '2026-10-19 00:00:00',
        eticket_content: '',
        ticket_content: '',
        allow_eticket: 1,
        show_date: 1,
        sales_closed_text: '',
        max_ticket: 0,
        valid: true,
        archived: false,
        product: [
            {
                event_id: 1,
                product_id: 2,
                price: '20.00',
                cost: '15.00',
                vat: '3.00',
                discount: '0.00',
                stock: 100,
                available: 100,
                used: 0,
                valid: true,
                mandatory: false,
                product_name: 'Adult ticket',
            },
        ],
    };
    const originalFetch = globalThis.fetch;

    globalThis.fetch = async () => ({
        json: async () => ({
            ok: false,
            data: [event],
            currentpage: 1,
            limit: 20,
            total: 1,
        }),
    });

    try {
        const result = await events.listEvents();
        const [resultEvent] = result.data;

        assert.ok(resultEvent.discount instanceof Money);
        assert.equal(resultEvent.discount.format(), '£1.50');
        assert.ok(resultEvent.prebook_fee instanceof Money);
        assert.equal(resultEvent.prebook_fee.format(), '£2.00');

        const [product] = resultEvent.product;
        for (const value of [product.price, product.cost, product.vat, product.discount]) {
            assert.ok(value instanceof Money);
        }
        assert.equal(product.price.format(), '£20.00');
        assert.equal(product.cost.format(), '£15.00');
        assert.equal(product.vat.format(), '£3.00');
        assert.equal(product.discount.format(), '£0.00');
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('single event discount is instantiated as a GBP Money value', async () => {
    const events = new Events();
    events.generateAuthHeaders = () => {};

    const response = {
        event: [
            {
                id: 1,
                internal_id: null,
                name: 'Example Event',
                description: 'An example event',
                datetime: '2026-10-20 19:00:00',
                featured: false,
                discount: '1.50',
                open_sales_datetime: '2026-10-01 00:00:00',
                close_sales_datetime: '2026-10-19 23:59:59',
                close_postage_datetime: '2026-10-18 12:00:00',
                eticket_content: '',
                ticket_content: '',
                allow_eticket: 1,
                show_date: 1,
                sales_closed_text: '',
                max_ticket: 0,
                valid: true,
                archived: false,
            },
        ],
        event_product: [],
        stile: [],
    };
    const originalFetch = globalThis.fetch;

    globalThis.fetch = async () => ({
        json: async () => ({ ok: false, data: response }),
    });

    try {
        const result = await events.getEvent('event-1');

        assert.ok(result.event[0].discount instanceof Money);
        assert.equal(result.event[0].discount.format(), '£1.50');
        assert.deepEqual(result.event_product, []);
        assert.deepEqual(result.stile, []);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('event search Date params are sent as FT formatted strings', async () => {
    const events = new Events();
    events.generateAuthHeaders = () => {};
    const originalFetch = globalThis.fetch;
    let body;

    globalThis.fetch = async (_url, options) => {
        body = JSON.parse(options.body);
        return { json: async () => ({ ok: false, data: [], currentpage: 1, limit: 20, total: 0 }) };
    };

    try {
        await events.listEvents({
            start_date: new Date(2026, 9, 1, 9, 5),
            close_sales_date: new Date(2026, 9, 19, 23, 59),
            updated_since: new Date(2026, 9, 2, 8, 7),
            name: 'Example',
        });

        assert.equal(body.start_date, '2026-10-01');
        assert.equal(body.close_sales_date, '2026-10-19');
        assert.equal(body.updated_since, '2026-10-02 08:07');
        assert.equal(body.end_date, undefined);
        assert.equal(body.name, 'Example');
    } finally {
        globalThis.fetch = originalFetch;
    }
});
