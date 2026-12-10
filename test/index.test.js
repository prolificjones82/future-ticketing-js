import assert from 'node:assert/strict';
import test from 'node:test';
import * as futureTicketing from '@prolificjones82/future-ticketing-js';
import {
    Account,
    AccountPublic,
    Events,
    FutureTicketingError,
    Money,
    Order,
    OrderCreating,
    OrderRenewals,
    OrderSearch,
    PrivateClient,
} from '@prolificjones82/future-ticketing-js';

test('the package entry point can be imported by name without a custom loader', () => {
    assert.equal(typeof futureTicketing, 'object');
});

test('the package entry point exports the public classes', () => {
    for (const exported of [
        Account,
        AccountPublic,
        Events,
        FutureTicketingError,
        Money,
        Order,
        OrderCreating,
        OrderRenewals,
        OrderSearch,
        PrivateClient,
    ]) {
        assert.equal(typeof exported, 'function');
    }
});
