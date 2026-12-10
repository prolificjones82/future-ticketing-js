import assert from 'node:assert/strict';
import test from 'node:test';
import {
    formatDate,
    isPaginatedResponse,
    numericPathSegment,
    pathSegment,
    toEventResponse,
    toEventSearchBody,
} from '../dist/Functions.js';
import { Money } from '../dist/Types/Money.js';

const GBP = { currency: 'GBP', locale: 'en-GB' };

test('formatDate formats supported PHP-style date tokens', () => {
    const date = new Date(Date.UTC(2026, 9, 3, 9, 5));

    assert.equal(formatDate(date, 'Y-m-d', 'UTC'), '2026-10-03');
    assert.equal(formatDate(date, 'Y-m-d H:i', 'UTC'), '2026-10-03 09:05');
    assert.equal(formatDate(date, 'd/m/Y', 'UTC'), '03/10/2026');
});

test('toEventSearchBody formats date params and preserves other params', () => {
    const params = {
        start_date: new Date(Date.UTC(2026, 9, 1, 9, 5)),
        end_date: new Date(Date.UTC(2026, 9, 2, 10, 6)),
        close_sales_date: new Date(Date.UTC(2026, 9, 3, 11, 7)),
        schedule_generate_date: new Date(Date.UTC(2026, 9, 4, 12, 8)),
        updated_since: new Date(Date.UTC(2026, 9, 5, 13, 9)),
        name: 'Example event',
    };

    assert.deepEqual(toEventSearchBody(params, 'UTC'), {
        ...params,
        start_date: '2026-10-01 09:05',
        end_date: '2026-10-02 10:06',
        close_sales_date: '2026-10-03 11:07',
        schedule_generate_date: '2026-10-04',
        updated_since: '2026-10-05',
    });
    assert.deepEqual(toEventSearchBody({ name: 'Example event' }, 'UTC'), {
        name: 'Example event',
        start_date: undefined,
        end_date: undefined,
        close_sales_date: undefined,
        schedule_generate_date: undefined,
        updated_since: undefined,
    });
});

test('toEventResponse converts event and product money fields', () => {
    const response = {
        id: 1,
        name: 'Example event',
        discount: '1.50',
        prebook_fee: 2,
        product: [
            {
                product_id: 2,
                product_name: 'Adult ticket',
                price: '20.00',
                cost: '15.00',
                vat: '3.00',
                discount: '0.50',
            },
        ],
    };

    const result = toEventResponse(response, 'Europe/Dublin', GBP);

    assert.equal(result.name, 'Example event');
    assert.ok(result.discount instanceof Money);
    assert.equal(result.discount.format(), '£1.50');
    assert.ok(result.prebook_fee instanceof Money);
    assert.equal(result.prebook_fee.format(), '£2.00');

    const [product] = result.product;
    assert.equal(product.product_name, 'Adult ticket');
    for (const [field, expected] of [
        ['price', '£20.00'],
        ['cost', '£15.00'],
        ['vat', '£3.00'],
        ['discount', '£0.50'],
    ]) {
        assert.ok(product[field] instanceof Money);
        assert.equal(product[field].format(), expected);
    }
});

test('toEventResponse uses the given currency and locale for money fields', () => {
    const result = toEventResponse(
        {
            discount: '1.50',
            prebook_fee: 2,
            product: [{ price: '20.00', cost: 0, vat: 0, discount: 0 }],
        },
        'Europe/Dublin',
        { currency: 'EUR', locale: 'en-IE' },
    );

    assert.equal(result.discount.format(), '€1.50');
    assert.equal(result.prebook_fee.currency, 'EUR');
    assert.equal(result.product[0].price.format(), '€20.00');
    assert.equal(result.product[0].price.locale, 'en-IE');
});

test('isPaginatedResponse accepts correctly shaped paginated responses', () => {
    assert.equal(isPaginatedResponse({ data: [], currentpage: 1, limit: 20, total: 0 }), true);
    assert.equal(
        isPaginatedResponse({ data: [{ id: 1 }], currentpage: 2, limit: 10, total: 11 }),
        true,
    );
});

test('isPaginatedResponse rejects values with missing or incorrectly typed fields', () => {
    for (const value of [
        null,
        undefined,
        'response',
        1,
        {},
        { currentpage: 1, limit: 20, total: 0 },
        { data: {}, currentpage: 1, limit: 20, total: 0 },
        { data: [], currentpage: '1', limit: 20, total: 0 },
        { data: [], currentpage: 1, limit: '20', total: 0 },
        { data: [], currentpage: 1, limit: 20, total: '0' },
    ]) {
        assert.equal(isPaginatedResponse(value), false);
    }
});

test('numericPathSegment accepts numeric IDs as strings or numbers', () => {
    assert.equal(numericPathSegment('123', 'eventId'), '123');
    assert.equal(numericPathSegment(45, 'eventId'), '45');
});

test('numericPathSegment rejects anything that is not a non-negative integer', () => {
    for (const value of ['', '.', '..', '../x', 'a?b=c', '1a', ' 1', '-1', -1, 1.5, NaN]) {
        assert.throws(() => numericPathSegment(value, 'eventId'), {
            message: 'Invalid eventId: expected a non-negative integer',
        });
    }
});

test('pathSegment encodes characters that would change the URL', () => {
    assert.equal(pathSegment('a/b?c#d', 'apiKey'), 'a%2Fb%3Fc%23d');
    assert.equal(pathSegment('start_date', 'order'), 'start_date');
});

test('pathSegment rejects empty and dot segments', () => {
    for (const value of ['', '.', '..']) {
        assert.throws(() => pathSegment(value, 'apiKey'), {
            message: 'Invalid apiKey: must not be empty, "." or ".."',
        });
    }
});
