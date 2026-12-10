import assert from 'node:assert/strict';
import test from 'node:test';
import { Events } from '../dist/Events/Events.js';
import { Money } from '../dist/Types/Money.js';

process.env.FUTURE_TICKETING_BASE_URL = 'https://external.futureticketing.ie';
process.env.FUTURE_TICKETING_VERSION = 'v1';
process.env.FUTURE_TICKETING_TIMEZONE = 'Europe/Dublin';

class MockFutureTicketingApi {
    constructor(routes) {
        this.routes = routes;
        this.requests = [];
    }

    fetch = async (url, options) => {
        const request = {
            url: String(url),
            method: options.method.toUpperCase(),
            body: options.body,
        };
        this.requests.push(request);

        const path = new URL(request.url).pathname;
        const response = this.routes[`${request.method} ${path}`];
        assert.ok(response, `Unexpected API request: ${request.method} ${path}`);

        return new Response(JSON.stringify(response));
    };
}

async function withMockApi(routes, run) {
    const originalFetch = globalThis.fetch;
    const api = new MockFutureTicketingApi(routes);
    globalThis.fetch = api.fetch;

    try {
        await run(api);
    } finally {
        globalThis.fetch = originalFetch;
    }
}

test('event money fields are instantiated as GBP Money values', async () => {
    const events = new Events();
    events.generateAuthHeaders = async () => {};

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

    await withMockApi(
        {
            'POST /v1/private/event/1/20/start_date': {
                data: [event],
                currentpage: 1,
                limit: 20,
                total: 1,
            },
        },
        async (api) => {
            const result = await events.listEvents();
            const [resultEvent] = result.data;

            assert.equal(api.requests.length, 1);
            assert.deepEqual(api.requests[0], {
                url: 'https://external.futureticketing.ie/v1/private/event/1/20/start_date',
                method: 'POST',
                body: undefined,
            });
            assert.equal(result.currentpage, 1);
            assert.equal(result.limit, 20);
            assert.equal(result.total, 1);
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
        },
    );
});

test('single event discount is instantiated as a GBP Money value', async () => {
    const events = new Events();
    events.generateAuthHeaders = async () => {};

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

    await withMockApi(
        {
            'GET /v1/private/event/get/1': {
                data: response,
            },
        },
        async (api) => {
            const result = await events.getEvent('1');

            assert.equal(api.requests.length, 1);
            assert.deepEqual(api.requests[0], {
                url: 'https://external.futureticketing.ie/v1/private/event/get/1',
                method: 'GET',
                body: undefined,
            });
            assert.ok(result.event[0].discount instanceof Money);
            assert.equal(result.event[0].discount.format(), '£1.50');
            assert.deepEqual(result.event_product, []);
            assert.deepEqual(result.stile, []);
        },
    );
});

test('event search Date params are sent as FT formatted strings', async () => {
    const events = new Events();
    events.generateAuthHeaders = async () => {};

    await withMockApi(
        {
            'POST /v1/private/event/1/20/start_date': {
                data: [],
                currentpage: 1,
                limit: 20,
                total: 0,
            },
        },
        async (api) => {
            await events.listEvents({
                // UTC instants; Irish summer time is UTC+1
                start_date: new Date(Date.UTC(2026, 9, 1, 8, 5)),
                close_sales_date: new Date(Date.UTC(2026, 9, 19, 22, 59)),
                updated_since: new Date(Date.UTC(2026, 9, 2, 7, 7)),
                name: 'Example',
            });

            assert.equal(api.requests.length, 1);
            assert.equal(
                api.requests[0].url,
                'https://external.futureticketing.ie/v1/private/event/1/20/start_date',
            );
            assert.equal(api.requests[0].method, 'POST');
            assert.deepEqual(JSON.parse(api.requests[0].body), {
                start_date: '2026-10-01 09:05',
                close_sales_date: '2026-10-19 23:59',
                updated_since: '2026-10-02',
                name: 'Example',
            });
        },
    );
});

test('Events methods reject unsafe path values without calling the API', async () => {
    const events = new Events();
    events.generateAuthHeaders = async () => {};

    await withMockApi({}, async (api) => {
        await assert.rejects(events.getEvent('..'), /Invalid eventId/);
        await assert.rejects(events.listEvents(undefined, '2/../1'), /Invalid page/);
        await assert.rejects(events.listEvents(undefined, 1, 20, '..'), /Invalid order/);
        assert.equal(api.requests.length, 0);
    });
});

const singleEvent = (discount) => ({
    event: [{ id: 1, name: 'Example Event', datetime: null, discount }],
    event_product: [],
    stile: [],
});

test('Events format money in the configured currency and locale', async () => {
    const events = new Events({ currency: 'EUR', locale: 'en-IE' });
    events.generateAuthHeaders = async () => {};

    await withMockApi(
        { 'GET /v1/private/event/get/1': { data: singleEvent('1.50') } },
        async () => {
            const [event] = (await events.getEvent('1')).event;
            assert.equal(event.discount.format(), '€1.50');
            assert.equal(event.discount.locale, 'en-IE');
        },
    );
});

test('Events read the currency and locale from environment variables', async () => {
    process.env.FUTURE_TICKETING_CURRENCY = 'EUR';
    process.env.FUTURE_TICKETING_LOCALE = 'de-DE';

    try {
        const events = new Events();
        events.generateAuthHeaders = async () => {};

        await withMockApi(
            { 'GET /v1/private/event/get/1': { data: singleEvent('1.50') } },
            async () => {
                const [event] = (await events.getEvent('1')).event;
                assert.equal(event.discount.format(), '1,50\u00a0€');
            },
        );
    } finally {
        delete process.env.FUTURE_TICKETING_CURRENCY;
        delete process.env.FUTURE_TICKETING_LOCALE;
    }
});

test('Events reject an invalid currency or locale before calling the API', async () => {
    for (const config of [{ currency: 'EURO' }, { locale: 'not a locale' }]) {
        const events = new Events(config);
        events.generateAuthHeaders = async () => {};

        await withMockApi({}, async (api) => {
            await assert.rejects(events.getEvent('1'), RangeError);
            await assert.rejects(events.listEvents(), RangeError);
            assert.equal(api.requests.length, 0);
        });
    }
});

test('event lists keep their paging fields when the API sends them as strings', async () => {
    const events = new Events();
    events.generateAuthHeaders = async () => {};

    await withMockApi(
        {
            'POST /v1/private/event/1/20/start_date': {
                data: [singleEvent('0').event[0]].map((event) => ({
                    ...event,
                    prebook_fee: '0',
                    product: [],
                })),
                currentpage: 1,
                limit: '1',
                total: '145',
            },
        },
        async () => {
            const result = await events.listEvents();
            assert.equal(result.currentpage, 1);
            assert.equal(result.limit, 1);
            assert.equal(result.total, 145);
            assert.equal(result.data[0].name, 'Example Event');
        },
    );
});
