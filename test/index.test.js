import assert from 'node:assert/strict';
import test from 'node:test';
import * as futureTicketing from 'future-ticketing';

test('the package entry point can be imported', () => {
    assert.equal(typeof futureTicketing, 'object');
});
