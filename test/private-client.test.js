import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { Account } from '../dist/Account/Account.js';
import { AccountPublic } from '../dist/Account/AccountPublic.js';
import { PrivateClient } from '../dist/Client/PrivateClient.js';
import { FutureTicketingError } from '../dist/Client/FutureTicketingError.js';

process.env.FUTURE_TICKETING_BASE_URL = 'https://external.futureticketing.ie';
process.env.FUTURE_TICKETING_VERSION = 'v1';
process.env.FUTURE_TICKETING_API_KEY = 'api-key';
process.env.FUTURE_TICKETING_PRIVATE_KEY = 'private-key';
process.env.FUTURE_TICKETING_CLIENT_UUID = 'client-uuid';

const TOKEN_KEY = 'ftToken:https://external.futureticketing.ie:api-key';
const TOKEN_PATH = '/oauth/token/api-key/private-key';
const PASSWORD_PATH = '/v1/private/account/customer/changepass';
const passwordRequest = {
    account_uuid: 'account-uuid',
    new_password: 'new-password',
    confirm_password: 'new-password',
};

const json = (body, status = 200) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });

async function withFetch(handler, run) {
    const originalFetch = globalThis.fetch;
    const calls = [];

    globalThis.fetch = async (url, options) => {
        const call = { url: new URL(String(url)), path: new URL(String(url)).pathname, options };
        calls.push(call);
        return handler(call);
    };

    try {
        return await run(calls);
    } finally {
        globalThis.fetch = originalFetch;
    }
}

const futureExpiry = () => new Date(Date.now() + 60 * 60 * 1000).toISOString();

class RecordingTokenStore {
    constructor(initial = {}) {
        this.items = new Map(Object.entries(initial));
        this.sets = [];
    }
    async get(key) {
        return this.items.get(key) ?? null;
    }
    async set(key, token) {
        this.sets.push({ key, token });
        this.items.set(key, token);
    }
}

beforeEach(() => {
    PrivateClient.clearTokenCache();
});

test('private requests send the access token as a Bearer Authorization header', async () => {
    await withFetch(
        ({ path }) =>
            path === TOKEN_PATH
                ? json({ token: 'abc123', expire: futureExpiry() })
                : json({ data: { reset: true } }),
        async (calls) => {
            await new Account(null).changePassword(passwordRequest);

            const apiCall = calls.find(({ path }) => path === PASSWORD_PATH);
            assert.ok(apiCall, 'changepass endpoint was not called');
            assert.equal(
                new Headers(apiCall.options.headers).get('Authorization'),
                'Bearer abc123',
            );
        },
    );
});

test('a valid cached access token is reused instead of requesting a new one', async () => {
    await withFetch(
        ({ path }) =>
            path === TOKEN_PATH
                ? json({ token: 'abc123', expire: futureExpiry() })
                : json({ data: { reset: true } }),
        async (calls) => {
            const account = new Account(null);
            await account.changePassword(passwordRequest);
            await account.changePassword(passwordRequest);
            await new Account(null).changePassword(passwordRequest);

            assert.equal(calls.filter(({ path }) => path === TOKEN_PATH).length, 1);
        },
    );
});

test('a token expiring later today is still treated as valid', async () => {
    const tokenStore = new RecordingTokenStore({
        [TOKEN_KEY]: { token: 'cached-token', expiresAt: Date.now() + 5 * 60 * 1000 },
    });

    await withFetch(
        () => json({ token: 'new-token', expire: futureExpiry() }),
        async (calls) => {
            assert.equal(await new Account({ tokenStore }).getAccessToken(), 'cached-token');
            assert.equal(calls.length, 0);
        },
    );
});

test('a cached token expiring within 120 seconds is refreshed early', async () => {
    const tokenStore = new RecordingTokenStore({
        [TOKEN_KEY]: { token: 'old-token', expiresAt: Date.now() + 90 * 1000 },
    });

    await withFetch(
        () => json({ token: 'new-token', expire: futureExpiry() }),
        async (calls) => {
            assert.equal(await new Account({ tokenStore }).getAccessToken(), 'new-token');
            assert.equal(calls.length, 1);
        },
    );
});

test('an expired cached token is replaced with a new one', async () => {
    const tokenStore = new RecordingTokenStore({
        [TOKEN_KEY]: { token: 'old-token', expiresAt: Date.now() - 1000 },
    });
    const expire = futureExpiry();

    await withFetch(
        () => json({ token: 'new-token', expire }),
        async (calls) => {
            assert.equal(await new Account({ tokenStore }).getAccessToken(), 'new-token');
            assert.equal(calls.length, 1);
            assert.equal(calls[0].path, TOKEN_PATH);
            assert.deepEqual(tokenStore.sets, [
                {
                    key: TOKEN_KEY,
                    token: { token: 'new-token', expiresAt: new Date(expire).getTime() },
                },
            ]);
        },
    );
});

test('works without sessionStorage being defined', async () => {
    assert.equal(typeof globalThis.sessionStorage, 'undefined');

    await withFetch(
        () => json({ token: 'abc123', expire: futureExpiry() }),
        async () => {
            assert.equal(await new Account().getAccessToken(), 'abc123');
        },
    );
});

test('clearTokenCache forces a new token to be requested', async () => {
    await withFetch(
        () => json({ token: 'abc123', expire: futureExpiry() }),
        async (calls) => {
            await new Account().getAccessToken();
            PrivateClient.clearTokenCache();
            await new Account().getAccessToken();

            assert.equal(calls.length, 2);
        },
    );
});

test('the in-memory cache is kept separately for each API key', async () => {
    await withFetch(
        ({ path }) => json({ token: `token-for-${path.split('/')[3]}`, expire: futureExpiry() }),
        async (calls) => {
            assert.equal(await new Account().getAccessToken(), 'token-for-api-key');
            assert.equal(
                await new Account({ apiKey: 'other-key' }).getAccessToken(),
                'token-for-other-key',
            );
            assert.equal(calls.length, 2);
        },
    );
});

test('the in-memory cache is kept separately for each base URL', async () => {
    await withFetch(
        ({ url }) => json({ token: `token-for-${url.host}`, expire: futureExpiry() }),
        async (calls) => {
            assert.equal(
                await new Account().getAccessToken(),
                'token-for-external.futureticketing.ie',
            );
            assert.equal(
                await new Account({ baseUrl: 'https://staging.example.test' }).getAccessToken(),
                'token-for-staging.example.test',
            );
            assert.equal(calls.length, 2);
        },
    );
});

test('config passed to the constructor is used without any environment variables', async () => {
    const savedEnv = { ...process.env };
    for (const key of Object.keys(process.env)) {
        if (key.startsWith('FUTURE_TICKETING_')) delete process.env[key];
    }

    try {
        await withFetch(
            ({ path }) =>
                path === '/oauth/token/cfg-api/cfg-private'
                    ? json({ token: 'cfg-token', expire: futureExpiry() })
                    : json({ data: { reset: true } }),
            async (calls) => {
                const config = {
                    baseUrl: 'https://cfg.example.test',
                    version: 'v2',
                    apiKey: 'cfg-api',
                    privateKey: 'cfg-private',
                    clientUUID: 'cfg-client',
                };

                await new Account(config).changePassword(passwordRequest);
                assert.equal(calls[0].path, '/oauth/token/cfg-api/cfg-private');
                assert.equal(calls.at(-1).path, '/v2/private/account/customer/changepass');
                assert.equal(
                    new Headers(calls.at(-1).options.headers).get('Authorization'),
                    'Bearer cfg-token',
                );

                await new AccountPublic(config).loginCustomer({ username: 'a', password: 'b' });
                assert.equal(JSON.parse(calls.at(-1).options.body).client_uuid, 'cfg-client');
            },
        );
    } finally {
        Object.assign(process.env, savedEnv);
    }
});

test('constructor config takes precedence over environment variables', async () => {
    await withFetch(
        () => json({ token: 'abc123', expire: futureExpiry() }),
        async (calls) => {
            await new Account({ baseUrl: 'https://override.example.test' }).getAccessToken();
            assert.equal(calls.length, 1);
            assert.equal(calls[0].url.host, 'override.example.test');
        },
    );
});

test('constructor headers are sent with every request', async () => {
    await withFetch(
        () => json({ token: 'abc123', expire: futureExpiry() }),
        async (calls) => {
            await new AccountPublic({ headers: { 'X-Custom': 'yes' } }).loginCustomer({
                username: 'a',
                password: 'b',
            });
            assert.equal(new Headers(calls[0].options.headers).get('X-Custom'), 'yes');
        },
    );
});

test('a non-2xx response throws with the API message', async () => {
    await withFetch(
        () => json({ message: 'Invalid credentials' }, 401),
        async () => {
            await assert.rejects(
                new AccountPublic(null).loginCustomer({ username: 'a', password: 'b' }),
                { message: 'Invalid credentials' },
            );
        },
    );
});

test('a non-2xx response without a JSON body throws with the HTTP status', async () => {
    await withFetch(
        () => new Response('<html>Bad Gateway</html>', { status: 502 }),
        async () => {
            await assert.rejects(
                new AccountPublic(null).loginCustomer({ username: 'a', password: 'b' }),
                /502/,
            );
        },
    );
});

test('a 2xx response with a non-JSON body throws a clear error', async () => {
    await withFetch(
        () => new Response('<html>oops</html>', { status: 200 }),
        async () => {
            await assert.rejects(
                new AccountPublic(null).loginCustomer({ username: 'a', password: 'b' }),
                { message: 'Future Ticketing API returned a non-JSON response (HTTP 200)' },
            );
        },
    );
});

test('a 2xx response with ok: false throws with the API message', async () => {
    await withFetch(
        () => json({ ok: false, message: 'Account locked' }),
        async () => {
            await assert.rejects(
                new AccountPublic(null).loginCustomer({ username: 'a', password: 'b' }),
                { message: 'Account locked' },
            );
        },
    );
});

test('private client applies the same error handling', async () => {
    const tokenStore = new RecordingTokenStore({
        [TOKEN_KEY]: { token: 'cached-token', expiresAt: Date.now() + 60 * 60 * 1000 },
    });

    await withFetch(
        () => json({ ok: false, message: 'Not allowed' }),
        async () => {
            await assert.rejects(new Account({ tokenStore }).changePassword(passwordRequest), {
                message: 'Not allowed',
            });
        },
    );
});

test('API and private keys are encoded in the token path', async () => {
    await withFetch(
        (call) =>
            call.path.startsWith('/oauth/token/')
                ? json({ data: { token: 'new-token', expire: futureExpiry() } })
                : json({ data: { reset: true } }),
        async (calls) => {
            await new Account({ apiKey: 'key/a', privateKey: 'secret?b#c' }).changePassword(
                passwordRequest,
            );
            assert.equal(calls[0].path, '/oauth/token/key%2Fa/secret%3Fb%23c');
        },
    );
});

test('token request errors never include the API or private key', async () => {
    await withFetch(
        (call) => {
            throw new TypeError(`Failed to parse URL from ${call.url}`, { cause: call.url });
        },
        async () => {
            await assert.rejects(new Account().changePassword(passwordRequest), (error) => {
                const text = `${error.message} ${String(error.cause ?? '')} ${error.stack}`;
                assert.doesNotMatch(text, /api-key|private-key/);
                assert.match(error.message, /Failed to parse URL from .*\[redacted\]/);
                return true;
            });
        },
    );
});

test('public GET requests are sent without a body, whatever the method case', async () => {
    await withFetch(
        () => json({ ok: true }),
        async (calls) => {
            const client = new AccountPublic();
            await client.makeRequest('get', '/public/example', { a: 1 });
            await client.makeRequest('GET', '/public/example', { a: 1 });
            assert.deepEqual(
                calls.map((call) => call.options.body),
                [undefined, undefined],
            );
        },
    );
});

const login = () => new AccountPublic(null).loginCustomer({ username: 'a', password: 'b' });

test('API errors are FutureTicketingErrors with the status and parsed body', async () => {
    for (const [response, status, body, message] of [
        [
            json({ message: 'Invalid credentials' }, 401),
            401,
            { message: 'Invalid credentials' },
            'Invalid credentials',
        ],
        [
            json({ error: '400', message: 'Order ID is mandatory' }, 400),
            400,
            { error: '400', message: 'Order ID is mandatory' },
            'Order ID is mandatory',
        ],
        [json({}, 429), 429, {}, 'Future Ticketing API request failed (HTTP 429)'],
        [
            new Response('<html>Bad Gateway</html>', { status: 502 }),
            502,
            '<html>Bad Gateway</html>',
            'Future Ticketing API request failed (HTTP 502)',
        ],
        [
            new Response('<html>oops</html>'),
            200,
            '<html>oops</html>',
            'Future Ticketing API returned a non-JSON response (HTTP 200)',
        ],
        [
            json({ ok: false, message: 'Account locked' }),
            200,
            { ok: false, message: 'Account locked' },
            'Account locked',
        ],
    ]) {
        await withFetch(
            () => response,
            async () => {
                await assert.rejects(login(), (error) => {
                    assert.ok(error instanceof FutureTicketingError, message);
                    assert.ok(error instanceof Error);
                    assert.equal(error.name, 'FutureTicketingError');
                    assert.equal(error.status, status);
                    assert.deepEqual(error.body, body);
                    assert.equal(error.message, message);
                    return true;
                });
            },
        );
    }
});

test('token request API errors keep their status, with the keys redacted', async () => {
    await withFetch(
        () => json({ message: 'Unknown key api-key / private-key' }, 401),
        async () => {
            await assert.rejects(new Account().changePassword(passwordRequest), (error) => {
                assert.ok(error instanceof FutureTicketingError);
                assert.equal(error.status, 401);
                assert.equal(error.message, 'Unknown key [redacted] / [redacted]');
                assert.equal(error.body, undefined);
                return true;
            });
        },
    );
});

test('HTTP methods are sent in upper case, which fetch only does itself for some methods', async () => {
    await withFetch(
        ({ path }) =>
            path === TOKEN_PATH
                ? json({ token: 'abc123', expire: futureExpiry() })
                : json({ data: { ok: true } }),
        async (calls) => {
            const account = new Account(null);
            await account.generateAuthHeaders();
            await account.makeRequest('patch', '/private/example', { a: 1 });
            await new AccountPublic(null).makeRequest('delete', '/public/example', { a: 1 });

            assert.equal(
                calls.find(({ path }) => path === '/v1/private/example').options.method,
                'PATCH',
            );
            assert.equal(calls.at(-1).options.method, 'DELETE');
            assert.equal(calls.find(({ path }) => path === TOKEN_PATH).options.method, 'GET');
        },
    );
});
