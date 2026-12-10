# Future Ticketing SDK

[![CI](https://github.com/prolificjones82/future-ticketing-js/actions/workflows/ci.yml/badge.svg)](https://github.com/prolificjones82/future-ticketing-js/actions/workflows/ci.yml)

TypeScript SDK for the [Future Ticketing](https://www.futureticketing.ie/) API.

- ES modules only, with TypeScript types included.
- Uses only web-standard APIs (`fetch`, `Headers`, `Response`), so it runs on Node.js 22+,
  Cloudflare Workers, Bun and Deno, and in any framework's server code (SvelteKit, Next.js,
  Astro, etc.).
- **Server-side only.** The private client needs your Future Ticketing private key, which must
  never be shipped to a browser.

## Installation

The package is published to GitHub Packages, which requires authentication even to install.

1. Create a GitHub personal access token (classic) with the `read:packages` scope.
2. Add an `.npmrc` to your project, next to `package.json`:

    ```ini
    @prolificjones82:registry=https://npm.pkg.github.com
    //npm.pkg.github.com/:_authToken=${NPM_TOKEN}
    ```

3. Make the token available as `NPM_TOKEN` and install:

    ```sh
    export NPM_TOKEN=ghp_your_token
    npm install @prolificjones82/future-ticketing-js
    ```

Commit the `.npmrc` but never the token itself. In CI and hosting build environments, set
`NPM_TOKEN` as a secret. In GitHub Actions within the same organisation you can use
`${{ secrets.GITHUB_TOKEN }}` with `permissions: packages: read`.

## Configuration

Settings can be passed to any client's constructor, or read from environment variables. A
value passed to the constructor takes precedence over its environment variable.

| Option       | Environment variable           | Needed by                                     |
| ------------ | ------------------------------ | --------------------------------------------- |
| `baseUrl`    | `FUTURE_TICKETING_BASE_URL`    | All clients                                   |
| `version`    | `FUTURE_TICKETING_VERSION`     | All clients (e.g. `v1`)                       |
| `apiKey`     | `FUTURE_TICKETING_API_KEY`     | `Account`, `Events`                           |
| `privateKey` | `FUTURE_TICKETING_PRIVATE_KEY` | `Account`, `Events`                           |
| `clientUUID` | `FUTURE_TICKETING_CLIENT_UUID` | `AccountPublic` (unless sent per request)     |
| `headers`    | —                              | Optional extra headers for every request      |
| `tokenStore` | —                              | Optional; see [Token caching](#token-caching) |

Environment variables are read from `process.env`. On runtimes where that isn't populated
(such as Cloudflare Workers without `nodejs_compat`), pass the values to the constructor.

## Usage in Node.js

```ts
import { Events } from '@prolificjones82/future-ticketing-js';

// Reads the FUTURE_TICKETING_* environment variables
const events = new Events();

const { data, currentpage, limit, total } = await events.listEvents(
    { start_date: new Date(), active: 1 },
    1, // page
    20, // limit
);

for (const event of data) {
    console.log(event.name, event.prebook_fee.format()); // e.g. "Example Event £2.00"
}

const single = await events.getEvent('event-id');
```

Or configure explicitly:

```ts
import { Account } from '@prolificjones82/future-ticketing-js';

const account = new Account({
    baseUrl: 'https://external.futureticketing.ie',
    version: 'v1',
    apiKey: process.env.FT_API_KEY,
    privateKey: process.env.FT_PRIVATE_KEY,
});

const addresses = await account.listCustomerAddresses('account-uuid');
```

Clients are cheap to create. Creating one per request is fine, because the API access token is
cached separately (see below).

## Usage with SvelteKit on Cloudflare

### 1. Keep the SDK on the server

Create the clients in `src/lib/server/`, which SvelteKit refuses to import into browser code.
Read configuration from `$env/dynamic/private`, which `adapter-cloudflare` fills from your
Worker's variables and secrets at runtime.

```ts
// src/lib/server/futureTicketing.ts
import { env } from '$env/dynamic/private';
import { AccountPublic, Events, type ClientConfig } from '@prolificjones82/future-ticketing-js';

const config = (): ClientConfig => ({
    baseUrl: env.FUTURE_TICKETING_BASE_URL,
    version: env.FUTURE_TICKETING_VERSION,
    apiKey: env.FUTURE_TICKETING_API_KEY,
    privateKey: env.FUTURE_TICKETING_PRIVATE_KEY,
    clientUUID: env.FUTURE_TICKETING_CLIENT_UUID,
});

export const events = () => new Events(config());
export const accountPublic = () => new AccountPublic(config());
```

```ts
// src/routes/events/+page.server.ts
import { events } from '$lib/server/futureTicketing';

export const load = async () => {
    const { data } = await events().listEvents({ start_date: new Date() });

    // Money values aren't serialisable; send plain values to the page
    return {
        events: data.map((event) => ({
            id: event.id,
            name: event.name,
            prebookFee: event.prebook_fee.format(),
        })),
    };
};
```

### 2. Set secrets

For production, add each value as a Worker secret:

```sh
npx wrangler secret put FUTURE_TICKETING_PRIVATE_KEY
```

Repeat for the other `FUTURE_TICKETING_*` values (non-secret ones such as the base URL can go
under `vars` in your Wrangler config instead). For local `vite dev`, put them in a git-ignored
`.env` file.

### 3. Allow Cloudflare's build to install the package

If Cloudflare builds your app (Workers Builds or Pages), add `NPM_TOKEN` as a build environment
variable so the `.npmrc` above can authenticate with GitHub Packages.

### 4. Optional: share the token across Workers with KV

By default each Worker isolate caches its own access token in memory. Cloudflare starts and
stops isolates freely, so you'll see more token requests than on a long-running server. To
share one token, store it in Workers KV.

Create a namespace and bind it in your Wrangler config:

```sh
npx wrangler kv namespace create FT_KV
```

```jsonc
// wrangler.jsonc
{
    "kv_namespaces": [{ "binding": "FT_KV", "id": "<id from the command above>" }],
}
```

Type the binding in `src/app.d.ts` (run `npx wrangler types` to generate the `KVNamespace`
type):

```ts
declare global {
    namespace App {
        interface Platform {
            env: { FT_KV: KVNamespace };
        }
    }
}

export {};
```

Then pass a KV-backed `tokenStore`:

```ts
// src/lib/server/futureTicketing.ts
import type { CachedToken, TokenStore } from '@prolificjones82/future-ticketing-js';

const kvTokenStore = (kv: KVNamespace): TokenStore => ({
    get: (key) => kv.get<CachedToken>(key, 'json'),
    set: (key, token) =>
        kv.put(key, JSON.stringify(token), {
            // KV requires a TTL of at least 60 seconds
            expirationTtl: Math.max(60, Math.floor((token.expiresAt - Date.now()) / 1000)),
        }),
});

export const events = (platform: App.Platform | undefined) =>
    new Events({
        ...config(),
        tokenStore: platform ? kvTokenStore(platform.env.FT_KV) : undefined,
    });
```

```ts
// src/routes/events/+page.server.ts
export const load = async ({ platform }) => {
    const { data } = await events(platform).listEvents();
    // ...
};
```

When `platform` is undefined (e.g. in plain `vite dev` without Cloudflare's platform proxy), the
client falls back to the in-memory cache.

### Customer login example

```ts
// src/routes/login/+page.server.ts
import { fail } from '@sveltejs/kit';
import { USER_COOKIE_HANDLE } from '@prolificjones82/future-ticketing-js';
import { accountPublic } from '$lib/server/futureTicketing';

export const actions = {
    default: async ({ request, cookies }) => {
        const form = await request.formData();

        try {
            const { token, expire } = await accountPublic().loginCustomer({
                username: String(form.get('email')),
                password: String(form.get('password')),
            });

            cookies.set(USER_COOKIE_HANDLE, token, {
                path: '/',
                httpOnly: true,
                secure: true,
                sameSite: 'lax',
                expires: new Date(expire),
            });
        } catch (error) {
            return fail(400, { message: (error as Error).message });
        }
    },
};
```

## Token caching

`Account` and `Events` call private endpoints, which need an API access token. The SDK requests
one using your API key and private key, then caches it until it expires.

- **Default:** an in-memory cache shared by every client in the same process (Node.js) or
  isolate (Cloudflare Workers), kept separately for each API key.
- **Custom:** pass any object implementing `TokenStore` as `tokenStore`. It receives a key and a
  plain `{ token, expiresAt }` object (`expiresAt` is a Unix timestamp in milliseconds).

```ts
interface TokenStore {
    get(key: string): Promise<CachedToken | null> | CachedToken | null;
    set(key: string, token: CachedToken): Promise<void> | void;
}
```

`PrivateClient.clearTokenCache()` empties the default in-memory cache, for example in tests.

## API

### `AccountPublic` (no access token needed)

`client_uuid` is filled in from the `clientUUID` config if you don't include it.

| Method                    | Endpoint                                 |
| ------------------------- | ---------------------------------------- |
| `loginCustomer(data)`     | `POST /public/login/customer`            |
| `registerCustomer(data)`  | `POST /public/login/customer/create`     |
| `forgottenPassword(data)` | `POST /public/login/customer/forgotpass` |
| `resetPassword(data)`     | `POST /public/login/customer/resetpass`  |

### `Account`

| Method                                                                  | Endpoint                                                          |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `changePassword(data)`                                                  | `POST /private/account/customer/changepass`                       |
| `updateCustomerAccount(customerId, data)`                               | `PUT /private/account/update/{customerId}`                        |
| `listCustomerAddresses(accountId, page = 1, limit = 20, order = 'asc')` | `GET /private/account/{accountId}/address/{page}/{limit}/{order}` |
| `getCustomerAddress(accountId, addressId)`                              | `GET /private/account/{accountId}/address/get/{addressId}`        |
| `addCustomerAddress(accountId, address)`                                | `PUT /private/account/{accountId}/address/add`                    |
| `updateCustomerAddress(accountId, addressId)`                           | `GET /private/account/{accountId}/address/update/{addressId}`     |

### `Events`

| Method                                                            | Endpoint                                     |
| ----------------------------------------------------------------- | -------------------------------------------- |
| `listEvents(search?, page = 1, limit = 20, order = 'start_date')` | `POST /private/event/{page}/{limit}/{order}` |
| `getEvent(eventId)`                                               | `GET /private/event/get/{eventId}`           |

`Date` values in the `listEvents` search (e.g. `start_date`, `updated_since`) are converted to
the API's date formats for you.

### Responses

- List methods return `{ data, currentpage, limit, total }`.
- Other private methods return the API's `data` object directly.
- Monetary fields on events and products (`discount`, `prebook_fee`, `price`, `cost`, `vat`)
  are `Money` instances: use `.amount` for the number or `.format()` for a GBP string such as
  `£1.50`.

### Errors

Every method throws an `Error` when:

- the API responds with a non-2xx status (the message is the API's `message`, or the status
  code);
- the response body isn't JSON;
- the response body contains `ok: false`;
- a required setting is missing from both the config and the environment.

## Known limitations

- `updateCustomerAddress` currently sends no address data.
- Date and time fields in responses (e.g. `datetime`) are typed as `Date` but are returned as
  the API's strings.
- `Date` values in searches are formatted using the server's local time zone.

## Development

```sh
npm install
npm test               # build, then run the tests with Node's built-in test runner
npm run check          # type check
npm run lint:package   # check the package's exports and types with publint and attw
npm run format         # format with Prettier (format:check to verify)
```

The entry point is `src/index.ts`; build output goes to `dist/`. All relative imports in `src/`
must end in `.js` so the built package loads in plain Node.js.

See [CHANGELOG.md](CHANGELOG.md) for release notes.

## License

GPL-3.0-or-later
