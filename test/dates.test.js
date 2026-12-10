import assert from 'node:assert/strict';
import test from 'node:test';
import {
    formatDate,
    parseApiDateTime,
    toEventResponse,
    toEventSearchBody,
} from '../dist/Functions.js';
import { Events } from '../dist/Events/Events.js';
import { AccountPublic } from '../dist/Account/AccountPublic.js';

process.env.FUTURE_TICKETING_BASE_URL = 'https://external.futureticketing.ie';
process.env.FUTURE_TICKETING_VERSION = 'v1';

const iso = (date) => date?.toISOString() ?? null;

test('parseApiDateTime reads API date-times as wall-clock time in the given zone', () => {
    // Irish summer time (UTC+1)
    assert.equal(
        iso(parseApiDateTime('2026-10-20 19:00:00', 'Europe/Dublin')),
        '2026-10-20T18:00:00.000Z',
    );
    // Irish winter time (UTC+0)
    assert.equal(
        iso(parseApiDateTime('2026-12-20 19:00:00', 'Europe/Dublin')),
        '2026-12-20T19:00:00.000Z',
    );
    // Without seconds (FT_DATETIME_FORMAT)
    assert.equal(
        iso(parseApiDateTime('2026-10-02 08:07', 'Europe/Dublin')),
        '2026-10-02T07:07:00.000Z',
    );
    // Date only means midnight in the zone
    assert.equal(iso(parseApiDateTime('2026-10-20', 'Europe/Dublin')), '2026-10-19T23:00:00.000Z');
    // Another zone
    assert.equal(
        iso(parseApiDateTime('2026-10-20 19:00:00', 'America/New_York')),
        '2026-10-20T23:00:00.000Z',
    );
    assert.equal(iso(parseApiDateTime('2026-10-20 19:00:00', 'UTC')), '2026-10-20T19:00:00.000Z');
});

test('parseApiDateTime keeps an explicit offset as given', () => {
    assert.equal(
        iso(parseApiDateTime('2023-02-12T15:19:21+00:00', 'Europe/Dublin')),
        '2023-02-12T15:19:21.000Z',
    );
    assert.equal(
        iso(parseApiDateTime('2026-07-01T10:00:00Z', 'America/New_York')),
        '2026-07-01T10:00:00.000Z',
    );
});

test('parseApiDateTime returns null for missing, zero or unreadable values', () => {
    for (const value of [null, undefined, '', '0000-00-00', '0000-00-00 00:00:00', 'soon']) {
        assert.equal(parseApiDateTime(value, 'Europe/Dublin'), null, String(value));
    }
});

test('formatDate formats in the given time zone, not the server zone', () => {
    // 23:30 UTC on 2 Oct is 00:30 on 3 Oct in Dublin
    const date = new Date(Date.UTC(2026, 9, 2, 23, 30));

    assert.equal(formatDate(date, 'Y-m-d H:i', 'Europe/Dublin'), '2026-10-03 00:30');
    assert.equal(formatDate(date, 'Y-m-d', 'Europe/Dublin'), '2026-10-03');
    assert.equal(formatDate(date, 'Y-m-d H:i', 'UTC'), '2026-10-02 23:30');
    assert.equal(formatDate(date, 'd/m/Y', 'UTC'), '02/10/2026');
});

test('toEventSearchBody formats Date params in the given time zone', () => {
    const body = toEventSearchBody(
        {
            start_date: new Date(Date.UTC(2026, 9, 2, 23, 30)),
            end_date: new Date(Date.UTC(2026, 9, 2, 23, 30)),
            close_sales_date: new Date(Date.UTC(2026, 9, 2, 23, 30)),
            schedule_generate_date: new Date(Date.UTC(2026, 9, 2, 23, 30)),
            updated_since: new Date(Date.UTC(2026, 9, 2, 23, 30)),
            name: 'Example',
        },
        'Europe/Dublin',
    );

    // Date-times for start/end/close sales, dates for schedule_generate_date / updated_since
    assert.equal(body.start_date, '2026-10-03 00:30');
    assert.equal(body.end_date, '2026-10-03 00:30');
    assert.equal(body.close_sales_date, '2026-10-03 00:30');
    assert.equal(body.schedule_generate_date, '2026-10-03');
    assert.equal(body.updated_since, '2026-10-03');
    assert.equal(body.name, 'Example');
});

test('toEventResponse converts event date-time strings to Dates', () => {
    const result = toEventResponse(
        {
            id: 1,
            datetime: '2026-10-20 19:00:00',
            open_sales_datetime: '2026-10-01 00:00:00',
            close_sales_datetime: '2026-10-19 23:59:59',
            close_postage_datetime: null,
            prebook_start_datetime: '2026-10-01 00:00:00',
            prebook_end_datetime: '2026-10-10 23:59:59',
            prebook_expiry_datetime: '0000-00-00 00:00:00',
            discount: '0',
            prebook_fee: '0',
            product: [],
        },
        'Europe/Dublin',
        { currency: 'GBP', locale: 'en-GB' },
    );

    assert.ok(result.datetime instanceof Date);
    assert.equal(iso(result.datetime), '2026-10-20T18:00:00.000Z');
    assert.equal(iso(result.open_sales_datetime), '2026-09-30T23:00:00.000Z');
    assert.equal(iso(result.close_sales_datetime), '2026-10-19T22:59:59.000Z');
    assert.equal(result.close_postage_datetime, null);
    assert.equal(iso(result.prebook_start_datetime), '2026-09-30T23:00:00.000Z');
    assert.equal(iso(result.prebook_end_datetime), '2026-10-10T22:59:59.000Z');
    assert.equal(result.prebook_expiry_datetime, null);
});

async function withJsonFetch(body, run) {
    const originalFetch = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, options) => {
        calls.push({ url: String(url), options });
        return new Response(JSON.stringify(body));
    };

    try {
        return await run(calls);
    } finally {
        globalThis.fetch = originalFetch;
    }
}

const apiEvent = {
    id: 1,
    datetime: '2026-10-20 19:00:00',
    open_sales_datetime: '2026-10-01 00:00:00',
    close_sales_datetime: '2026-10-19 23:59:59',
    close_postage_datetime: '2026-10-18 12:00:00',
    discount: '0',
};

async function withTimeZoneEnv(value, run) {
    const saved = process.env.FUTURE_TICKETING_TIMEZONE;
    if (value === undefined) delete process.env.FUTURE_TICKETING_TIMEZONE;
    else process.env.FUTURE_TICKETING_TIMEZONE = value;

    try {
        return await run();
    } finally {
        if (saved === undefined) delete process.env.FUTURE_TICKETING_TIMEZONE;
        else process.env.FUTURE_TICKETING_TIMEZONE = saved;
    }
}

test('Events reads the time zone from FUTURE_TICKETING_TIMEZONE', async () => {
    await withTimeZoneEnv('Europe/Dublin', async () => {
        const events = new Events();
        events.generateAuthHeaders = async () => {};

        await withJsonFetch(
            {
                data: [{ ...apiEvent, prebook_fee: '0', product: [] }],
                currentpage: 1,
                limit: 20,
                total: 1,
            },
            async (calls) => {
                const result = await events.listEvents({
                    start_date: new Date(Date.UTC(2026, 9, 2, 23, 30)),
                });

                assert.equal(iso(result.data[0].datetime), '2026-10-20T18:00:00.000Z');
                assert.equal(JSON.parse(calls[0].options.body).start_date, '2026-10-03 00:30');
            },
        );
    });
});

test('Events uses the configured time zone for responses and searches', async () => {
    const events = new Events({ timeZone: 'UTC' });
    events.generateAuthHeaders = async () => {};

    await withJsonFetch(
        {
            data: [{ ...apiEvent, prebook_fee: '0', product: [] }],
            currentpage: 1,
            limit: 20,
            total: 1,
        },
        async (calls) => {
            const result = await events.listEvents({
                start_date: new Date(Date.UTC(2026, 9, 2, 23, 30)),
            });

            assert.equal(iso(result.data[0].datetime), '2026-10-20T19:00:00.000Z');
            assert.equal(JSON.parse(calls[0].options.body).start_date, '2026-10-02 23:30');
        },
    );
});

test('getEvent converts event and stile dates', async () => {
    const events = new Events({ timeZone: 'Europe/Dublin' });
    events.generateAuthHeaders = async () => {};

    await withJsonFetch(
        {
            data: {
                event: [apiEvent],
                event_product: [],
                stile: [{ group_date: '2026-10-20', scanner: 'Gate A', scanned: 1, child: 0 }],
            },
        },
        async () => {
            const result = await events.getEvent('1');

            assert.equal(iso(result.event[0].datetime), '2026-10-20T18:00:00.000Z');
            assert.equal(iso(result.event[0].close_postage_datetime), '2026-10-18T11:00:00.000Z');
            assert.equal(iso(result.stile[0].group_date), '2026-10-19T23:00:00.000Z');
            assert.equal(result.stile[0].scanner, 'Gate A');
        },
    );
});

test('Events requires a time zone, with no default', async () => {
    await withTimeZoneEnv(undefined, async () => {
        const events = new Events();
        events.generateAuthHeaders = async () => {};

        await withJsonFetch({ data: [], currentpage: 1, limit: 20, total: 0 }, async (calls) => {
            await assert.rejects(events.listEvents(), /FUTURE_TICKETING_TIMEZONE/);
            assert.equal(calls.length, 0);
        });
    });
});

test('an invalid time zone is rejected with a clear error', async () => {
    const events = new Events({ timeZone: 'Not/AZone' });
    events.generateAuthHeaders = async () => {};

    await withJsonFetch({ data: [], currentpage: 1, limit: 20, total: 0 }, async () => {
        await assert.rejects(events.listEvents(), /Invalid time zone "Not\/AZone"/);
    });
});

test('clients that do not use dates can be created without a time zone', async () => {
    await withTimeZoneEnv(undefined, async () => {
        assert.doesNotThrow(() => new AccountPublic());
    });
});

test('parseApiDateTime handles times either side of the Irish clock changes', () => {
    for (const [value, expected] of [
        ['2026-03-29 00:30', '2026-03-29T00:30:00.000Z'], // before spring forward (GMT)
        ['2026-03-29 02:30', '2026-03-29T01:30:00.000Z'], // after spring forward (IST)
        ['2026-10-25 00:30', '2026-10-24T23:30:00.000Z'], // before fall back (IST)
        ['2026-10-25 02:30', '2026-10-25T02:30:00.000Z'], // after fall back (GMT)
    ]) {
        assert.equal(iso(parseApiDateTime(value, 'Europe/Dublin')), expected, value);
    }
});
