import assert from 'node:assert/strict';
import test from 'node:test';
import { Events } from '../dist/Events/Events.js';

process.env.FUTURE_TICKETING_BASE_URL = 'https://external.futureticketing.ie';
process.env.FUTURE_TICKETING_VERSION = 'v1';
process.env.FUTURE_TICKETING_TIMEZONE = 'UTC';

const BASE = 'https://external.futureticketing.ie/v1/private/event/';

const apiEvent = {
    id: '1',
    internal_id: null,
    name: 'Event Name',
    datetime: '2018-02-10 00:00:00',
    featured: '0',
    discount: '0.00',
    valid: '0',
    archived: '1',
};

const apiEntryProduct = {
    event_id: '1',
    product_id: '2',
    product_name: 'Product Two',
    scanned: '124',
    not_scanned: 76,
    total_sold: '200',
    event_specific_product: 0,
};

async function withFetch(responseJson, run) {
    const originalFetch = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, options) => {
        calls.push({ url: String(url), method: options.method });
        return new Response(JSON.stringify(responseJson));
    };
    try {
        return await run(calls);
    } finally {
        globalThis.fetch = originalFetch;
    }
}

function createEvents() {
    const events = new Events();
    events.generateAuthHeaders = async () => {};
    return events;
}

test('getEventEntry calls the documented entry endpoint', async () => {
    await withFetch(
        {
            data: {
                event: [apiEvent],
                event_product: [apiEntryProduct],
                stile: [
                    {
                        group_date: '2018-02-10',
                        scanner: 'Scanner One',
                        scanned: '162',
                        child: '11',
                    },
                ],
            },
        },
        async (calls) => {
            const entry = await createEvents().getEventEntry(1);

            assert.deepEqual(calls[0], { url: `${BASE}entry/1`, method: 'GET' });
            assert.equal(entry.event[0].id, 1);
            assert.equal(entry.event[0].archived, true);
            assert.equal(entry.event_product[0].total_sold, 200);
            assert.equal(entry.stile[0].scanned, 162);
            assert.ok(entry.stile[0].group_date instanceof Date);
        },
    );
});

test('getEventTicketEntry returns the scanned tickets', async () => {
    await withFetch(
        {
            data: {
                event: [apiEvent],
                event_product: [apiEntryProduct],
                scanned: [
                    {
                        order_id: '10',
                        order_detail_id: '20',
                        barcode: '0012345678905',
                        stile: 'Gate A',
                        scandatetime: '2018-02-10 19:30:00',
                    },
                ],
            },
        },
        async (calls) => {
            const entry = await createEvents().getEventTicketEntry('1');

            assert.deepEqual(calls[0], { url: `${BASE}entryticket/1`, method: 'GET' });
            assert.equal(entry.event[0].valid, false);
            assert.equal(entry.event_product[0].scanned, 124);
            assert.deepEqual(entry.scanned, [
                {
                    order_id: 10,
                    order_detail_id: 20,
                    barcode: '0012345678905',
                    stile: 'Gate A',
                    scandatetime: new Date(Date.UTC(2018, 1, 10, 19, 30)),
                },
            ]);
        },
    );
});

test('the event lookups list groups, category types and categories', async () => {
    const events = createEvents();
    for (const [call, path, response, expected] of [
        [
            () => events.listEventGroups(),
            'group',
            { data: [{ id: 1, name: 'Group', ordering: '2', valid: true }] },
            [{ id: 1, name: 'Group', ordering: 2, valid: true }],
        ],
        [
            () => events.listEventCategoryTypes(),
            'category_type',
            { data: [{ id: '3', name: 'Type', valid: '1' }] },
            [{ id: 3, name: 'Type', valid: true }],
        ],
        [
            () => events.listEventCategories(),
            'category',
            {
                data: [
                    {
                        id: 4,
                        type_id: '3',
                        name: 'Cat',
                        description: '',
                        ordering: 1,
                        valid: false,
                    },
                ],
            },
            [{ id: 4, type_id: 3, name: 'Cat', description: '', ordering: 1, valid: false }],
        ],
    ]) {
        await withFetch(response, async (calls) => {
            assert.deepEqual(await call(), expected);
            assert.deepEqual(calls[0], { url: `${BASE}${path}`, method: 'GET' });
        });
    }
});

test('getEventTransferSummary returns the summary without the query echo', async () => {
    await withFetch(
        {
            data: {
                id: '7',
                name: 'Final',
                transfer_summary: {
                    assigned: 10,
                    not_assigned_b2b: 2,
                    not_assigned_b2c: '3',
                    transferring: 1,
                },
            },
            query: { event_id: '7' },
        },
        async (calls) => {
            assert.deepEqual(await createEvents().getEventTransferSummary(7), {
                id: 7,
                name: 'Final',
                transfer_summary: {
                    assigned: 10,
                    not_assigned_b2b: 2,
                    not_assigned_b2c: 3,
                    transferring: 1,
                },
            });
            assert.deepEqual(calls[0], { url: `${BASE}transfer-summary/7`, method: 'GET' });
        },
    );
});

test('the event methods reject invalid IDs before calling the API', async () => {
    const events = createEvents();
    await withFetch({}, async (calls) => {
        await assert.rejects(events.getEventEntry('..'), /Invalid eventId/);
        await assert.rejects(events.getEventTicketEntry('1/2'), /Invalid eventId/);
        await assert.rejects(events.getEventTransferSummary('x'), /Invalid eventId/);
        assert.equal(calls.length, 0);
    });
});
