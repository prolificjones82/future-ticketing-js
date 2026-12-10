import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { Account } from '../dist/Account/Account.js';
import { AccountPublic } from '../dist/Account/AccountPublic.js';
import { FutureTicketingError } from '../dist/Client/FutureTicketingError.js';
import { PrivateClient } from '../dist/Client/PrivateClient.js';

process.env.FUTURE_TICKETING_BASE_URL = 'https://external.futureticketing.ie';
process.env.FUTURE_TICKETING_VERSION = 'v1';
process.env.FUTURE_TICKETING_API_KEY = 'api-key';
process.env.FUTURE_TICKETING_PRIVATE_KEY = 'private-key';
process.env.FUTURE_TICKETING_CLIENT_UUID = 'client-uuid';

/** Fail rather than hang if a request is never aborted */
const LIMIT = { timeout: 2000 };

const originalFetch = globalThis.fetch;
let calls;

/**
 * Keep the event loop alive until the signal aborts, as a real fetch's open socket does.
 * AbortSignal.timeout's timer doesn't, so without this Node 22 ends the test early.
 */
const keepAliveUntilAborted = (signal) => {
    const timer = setInterval(() => {}, 1000);
    signal?.addEventListener('abort', () => clearInterval(timer));
};

/** Like a real fetch, rejects with the signal's reason when it aborts, and otherwise never settles */
const hangingFetch = async (url, options) => {
    calls.push({ url, options });
    keepAliveUntilAborted(options.signal);
    return new Promise((_, reject) => {
        options.signal?.addEventListener('abort', () => reject(options.signal.reason));
    });
};

/** Sends headers straight away, then a body that never finishes until the signal aborts */
const hangingBodyFetch = async (url, options) => {
    calls.push({ url, options });
    keepAliveUntilAborted(options.signal);
    return new Response(
        new ReadableStream({
            start(controller) {
                options.signal?.addEventListener('abort', () =>
                    controller.error(options.signal.reason),
                );
            },
        }),
    );
};

const login = (client) => client.loginCustomer({ username: 'a', password: 'b' });

const isTimeout = (ms) => (error) => {
    assert.ok(error instanceof FutureTicketingError);
    assert.equal(error.status, 0);
    assert.equal(error.body, undefined);
    assert.equal(error.message, `Future Ticketing API request timed out after ${ms}ms`);
    return true;
};

beforeEach(() => {
    calls = [];
    PrivateClient.clearTokenCache();
});

afterEach(() => {
    globalThis.fetch = originalFetch;
    delete process.env.FUTURE_TICKETING_TIMEOUT;
});

test(
    'a request that takes longer than timeout throws a FutureTicketingError with status 0',
    LIMIT,
    async () => {
        globalThis.fetch = hangingFetch;
        await assert.rejects(login(new AccountPublic({ timeout: 20 })), isTimeout(20));
    },
);

test('the timeout also covers reading the response body', LIMIT, async () => {
    globalThis.fetch = hangingBodyFetch;
    await assert.rejects(login(new AccountPublic({ timeout: 20 })), isTimeout(20));
});

test('the timeout can be set with FUTURE_TICKETING_TIMEOUT', LIMIT, async () => {
    process.env.FUTURE_TICKETING_TIMEOUT = '20';
    globalThis.fetch = hangingFetch;
    await assert.rejects(login(new AccountPublic()), isTimeout(20));
});

test('the timeout applies to the access token request', LIMIT, async () => {
    globalThis.fetch = hangingFetch;
    await assert.rejects(
        new Account({ timeout: 20 }).changePassword({
            account_uuid: 'uuid',
            new_password: 'a',
            confirm_password: 'a',
        }),
        isTimeout(20),
    );
    assert.equal(new URL(calls[0].url).pathname, '/oauth/token/api-key/private-key');
});

test('without timeout or signal, no signal is passed to fetch', LIMIT, async () => {
    globalThis.fetch = async (url, options) => {
        calls.push({ url, options });
        return new Response(JSON.stringify({ sent: true }));
    };
    await login(new AccountPublic());
    assert.equal(calls[0].options.signal, undefined);
});

test('a signal from the caller cancels the request and is rethrown unchanged', LIMIT, async () => {
    globalThis.fetch = hangingFetch;
    const controller = new AbortController();
    const request = login(new AccountPublic({ signal: controller.signal, timeout: 60_000 }));
    controller.abort();

    await assert.rejects(request, (error) => {
        assert.ok(!(error instanceof FutureTicketingError));
        assert.equal(error.name, 'AbortError');
        return true;
    });
});

test('an invalid timeout throws when the client is created', LIMIT, () => {
    for (const timeout of [0, -5, 1.5, Number.NaN]) {
        assert.throws(() => new AccountPublic({ timeout }), {
            message:
                'Invalid "timeout" config or FUTURE_TICKETING_TIMEOUT environment variable: expected a positive whole number of milliseconds.',
        });
    }

    process.env.FUTURE_TICKETING_TIMEOUT = '5s';
    assert.throws(() => new AccountPublic(), /Invalid "timeout"/);
});
