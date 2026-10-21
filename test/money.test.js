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
