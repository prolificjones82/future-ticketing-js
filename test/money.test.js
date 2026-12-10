import assert from 'node:assert/strict';
import test from 'node:test';
import { Money } from '../dist/Types/Money.js';

test('Money formats numeric values as GBP currency', () => {
    assert.equal(new Money(1234.5).format(), '£1,234.50');
    assert.equal(new Money('0.00').toString(), '£0.00');
});

test('Money rejects values that are not finite numbers', () => {
    for (const value of ['', 'invalid', Number.NaN, Number.POSITIVE_INFINITY]) {
        assert.throws(() => new Money(value), {
            name: 'TypeError',
            message: 'Money amount must be a finite number.',
        });
    }
});

test('Money defaults to GBP in the en-GB locale', () => {
    const money = new Money(1);
    assert.equal(money.currency, 'GBP');
    assert.equal(money.locale, 'en-GB');
});

test('Money formats amounts in the given currency and locale', () => {
    assert.equal(new Money(1234.5, { currency: 'EUR' }).format(), '€1,234.50');
    assert.equal(
        new Money(1234.5, { currency: 'EUR', locale: 'de-DE' }).format(),
        '1.234,50\u00a0€',
    );
});

test('Money normalises the currency code to upper case', () => {
    assert.equal(new Money(1, { currency: 'eur' }).currency, 'EUR');
});

test('Money rejects an invalid currency or locale', () => {
    assert.throws(() => new Money(1, { currency: 'EURO' }), RangeError);
    assert.throws(() => new Money(1, { locale: 'not a locale' }), RangeError);
});

test('currencyFromApi maps STG to GBP and falls back when the code is missing', async () => {
    const { currencyFromApi } = await import('../dist/Types/Money.js');
    assert.equal(currencyFromApi('EUR', 'GBP'), 'EUR');
    assert.equal(currencyFromApi('eur', 'GBP'), 'EUR');
    assert.equal(currencyFromApi('STG', 'EUR'), 'GBP');
    for (const missing of [undefined, null, '', '  ']) {
        assert.equal(currencyFromApi(missing, 'EUR'), 'EUR');
    }
});
