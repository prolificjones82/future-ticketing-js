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

```sh
npm install @prolificjones82/future-ticketing-js
```

## Configuration

Settings can be passed to any client's constructor, or read from environment variables. A
value passed to the constructor takes precedence over its environment variable.

| Option       | Environment variable           | Needed by                                               |
| ------------ | ------------------------------ | ------------------------------------------------------- |
| `baseUrl`    | `FUTURE_TICKETING_BASE_URL`    | All clients                                             |
| `version`    | `FUTURE_TICKETING_VERSION`     | All clients (e.g. `v1`)                                 |
| `apiKey`     | `FUTURE_TICKETING_API_KEY`     | `Account`, `Events`, `Order`                            |
| `privateKey` | `FUTURE_TICKETING_PRIVATE_KEY` | `Account`, `Events`, `Order`                            |
| `clientUUID` | `FUTURE_TICKETING_CLIENT_UUID` | `AccountPublic` (unless sent per request)               |
| `headers`    | —                              | Optional extra headers for every request                |
| `tokenStore` | —                              | Optional; see [Token caching](#token-caching)           |
| `timeZone`   | `FUTURE_TICKETING_TIMEZONE`    | `Events`, `Order`; see [Dates](#dates-and-time-zones)   |
| `currency`   | `FUTURE_TICKETING_CURRENCY`    | Optional; see [Money](#money) (default `GBP`)           |
| `locale`     | `FUTURE_TICKETING_LOCALE`      | Optional; see [Money](#money) (default `en-GB`)         |
| `timeout`    | `FUTURE_TICKETING_TIMEOUT`     | Optional; see [Timeouts](#timeouts-and-cancelling) (ms) |
| `signal`     | —                              | Optional; see [Timeouts](#timeouts-and-cancelling)      |

Environment variables are read from `process.env`. On runtimes where that isn't populated
(such as Cloudflare Workers without `nodejs_compat`), pass the values to the constructor.

### Timeouts and cancelling

By default a request waits as long as the API takes. Set `timeout` (or
`FUTURE_TICKETING_TIMEOUT`) to a number of milliseconds to abort any request, including the
access token request and reading the response, that takes longer. It then throws a
`FutureTicketingError` with `status` `0` (see [Errors](#errors)).

Pass an `AbortSignal` as `signal` to cancel requests yourself. In SvelteKit, `request.signal`
stops the API calls when the visitor disconnects:

```ts
export const load = async ({ request }) => {
    const events = new Events({ ...config(), timeout: 10_000, signal: request.signal });
    // ...
};
```

When the signal aborts, its reason (usually an `AbortError`) is thrown as it is.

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

const single = await events.getEvent('123');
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

const addresses = await account.listCustomerAddresses('75736');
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
    timeZone: env.FUTURE_TICKETING_TIMEZONE,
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

### 3. Optional: share the token across Workers with KV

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
one using your API key and private key, then caches it. A cached token is replaced once it has
120 seconds or less left, so it can't expire partway through a request.

- **Default:** an in-memory cache shared by every client in the same process (Node.js) or
  isolate (Cloudflare Workers), kept separately for each base URL and API key. The same key
  used against staging and live gets two tokens.
- **Custom:** pass any object implementing `TokenStore` as `tokenStore`. It receives a key
  (`ftToken:<baseUrl>:<apiKey>`) and a plain `{ token, expiresAt }` object (`expiresAt` is a
  Unix timestamp in milliseconds).

```ts
interface TokenStore {
    get(key: string): Promise<CachedToken | null> | CachedToken | null;
    set(key: string, token: CachedToken): Promise<void> | void;
}
```

`PrivateClient.clearTokenCache()` empties the default in-memory cache, for example in tests.

The Future Ticketing API only accepts the API key and private key in the token request's URL
(`{baseUrl}/oauth/token/{apiKey}/{privateKey}`, without the API version). The SDK URL-encodes them
and removes them from the message of any error the token request throws, but don't log outgoing
request URLs in your app (for example in a `fetch` wrapper or a logging proxy).

## API

The request and response types are exported, so you can use them in your own code:

```ts
import type { EventResponse, EventSearchParams } from '@prolificjones82/future-ticketing-js';
```

These include `EventSearchParams`, `EventResponse`, `SingleEventResponse`, `PaginatedResponse`,
`CustomerAddress`, `AddressRequest`, `UpdateCustomerRequest`, the other account request and response
types (including `CustomerAccount`), the order types (`AddOrderRequest`, `OrderSearchParams`,
`OrderResponse`, `PreviousOrder`, …), `OrderDirection` and `OrderEvent`.

### `AccountPublic` (no access token needed)

`client_uuid` is filled in from the `clientUUID` config if you don't include it. The SDK sends a
copy of your request, so the object you pass in isn't changed.

| Method                    | Endpoint                                 |
| ------------------------- | ---------------------------------------- |
| `loginCustomer(data)`     | `POST /public/login/customer`            |
| `registerCustomer(data)`  | `POST /public/login/customer/create`     |
| `forgottenPassword(data)` | `POST /public/login/customer/forgotpass` |
| `resetPassword(data)`     | `POST /public/login/customer/resetpass`  |

### `Account`

| Method                                                                  | Endpoint                                                           | Returns                                                                |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `changePassword(data)`                                                  | `POST /private/account/customer/changepass`                        | `{ sent }`                                                             |
| `updateCustomerAccount(customerId, data)`                               | `PUT /private/account/update/{customerId}`                         | `{ updated, id }`                                                      |
| `listCustomerAddresses(accountId, page = 1, limit = 20, order = 'asc')` | `GET /private/account/{accountId}/address/{page}/{limit}/{order}`  | `{ data: CustomerAddress[], currentpage, limit, total }`               |
| `getCustomerAddress(accountId, addressId)`                              | `GET /private/account/{accountId}/address/get/{addressId}`         | `CustomerAddress`                                                      |
| `addCustomerAddress(accountId, address)`                                | `POST /private/account/{accountId}/address/add`                    | `{ added, id, data: { id, uuid } }`                                    |
| `updateCustomerAddress(accountId, addressId, address)`                  | `PUT /private/account/{accountId}/address/update/{addressId}`      | `{ updated, id }`                                                      |
| `listCustomerAccounts(page = 1, limit = 20, order = 'id')`              | `GET /private/account/{page}/{limit}/{order}`                      | `{ data: CustomerAccount[], currentpage, limit, total }`               |
| `searchCustomerAccounts(params?, page = 1, limit = 20, order = 'id')`   | `POST /private/account/{page}/{limit}/{order}`                     | `{ data: CustomerAccount[], currentpage, limit, total }`               |
| `getCustomerAccount(accountId)`                                         | `GET /private/account/get/{accountId}`                             | `CustomerAccount`                                                      |
| `addCustomerAccount(account)`                                           | `POST /private/account/add`                                        | `{ added, email, id, data }`                                           |
| `updateCustomerCategories(customerId, categories, overwrite = false)`   | `POST /private/account/{customerId}/category/update`               | `{ updated, id }[]`                                                    |
| `listActiveTickets(params)`                                             | `POST /private/account/activeticket`                               | `{ transfer, data: { active, … } }`                                    |
| `checkTicketTransfer(params)`                                           | `POST /private/transfer/checkticket`                               | `{ transfer, data? }`                                                  |
| `listRewards(accountId, params?, page = 1, limit = 20, order = 'asc')`  | `POST /private/account/{accountId}/rewards/{page}/{limit}/{order}` | `{ data: RewardTransaction[], …, balance? }`                           |
| `checkAccountStatus({ email?, mobile? })`                               | `POST /private/account/accountstatus`                              | `{ status, expiry?, note? }`                                           |
| `anonymiseCustomer({ account_id?, order_id? })`                         | `POST /private/account/anonymise`                                  | `{ order_anonymised, account_address_anonymised, account_anonymised }` |

- `updateCustomerAccount` only needs the fields being changed (`email`, `first_name`,
  `second_name`, `mobile`, etc.).
- `addCustomerAddress` and `updateCustomerAddress` take an address request: `address1` and
  `country` (a Future Ticketing country **ID**, not a name) are required; `name`,
  `address2`–`address6`, `county`, `postcode` and `phone` are optional. Updates also accept
  `update_active_order` and `archived`. The SDK wraps the address as
  `{ accountaddress: [address] }` for you.
- The API wraps single results in an array and sends some IDs as strings. These methods return
  the single object, with `id` as a number.
- **Customer accounts never include the `password` hash** the API sends: the SDK removes it.
  `CustomerAccount` dates (`added`, `last_order_date`, `edited`, `dob`) are `Date | null`, and the
  `0`/`1` flags (`more_info`, `archived`, `order_block`, …) are booleans.
- Account search dates (`start_date`, `end_date`, `updated_since`) and `listRewards`'
  `updated_since` are sent as `Y-m-d`; a new account's `dob` as `Y-m-d`, and company / category
  `added` dates as `Y-m-d H:i`, all in the configured time zone. These methods need `timeZone`.
- `listActiveTickets` takes `expand` options (`pending_accept`, `pending_transfer`,
  `transferred`, `rejected`, …) for the ticket transfer lists. FT Rewards `value` is `Money`.

### `Events`

| Method                                                            | Endpoint                                        |
| ----------------------------------------------------------------- | ----------------------------------------------- |
| `listEvents(search?, page = 1, limit = 20, order = 'start_date')` | `POST /private/event/{page}/{limit}/{order}`    |
| `getEvent(eventId)`                                               | `GET /private/event/get/{eventId}`              |
| `getEventEntry(eventId)`                                          | `GET /private/event/entry/{eventId}`            |
| `getEventTicketEntry(eventId)`                                    | `GET /private/event/entryticket/{eventId}`      |
| `listEventGroups()`                                               | `GET /private/event/group`                      |
| `listEventCategoryTypes()`                                        | `GET /private/event/category_type`              |
| `listEventCategories()`                                           | `GET /private/event/category`                   |
| `getEventTransferSummary(eventId)`                                | `GET /private/event/transfer-summary/{eventId}` |

`getEvent` and `getEventEntry` return the same `{ event, event_product, stile }` shape;
`getEventTicketEntry` returns `scanned` (each ticket scan, with `scandatetime` as a `Date`) in
place of `stile`. The transfer summary's counts overlap, so don't add them together.

`Date` values in the `listEvents` search are converted to the formats in the API docs, in the
API's time zone (see below): `start_date`, `end_date` and `close_sales_date` are sent as a date
and time (`2026-10-20 19:00`), `schedule_generate_date` and `updated_since` as a date
(`2026-10-20`).

### Orders

`Order` groups the order endpoints as the API docs do. Each group shares the same config and
access token, and can also be created on its own (`new OrderSearch(config)`, etc.):

```ts
import { Order } from '@prolificjones82/future-ticketing-js';

const order = new Order(); // or new Order(config)

const found = await order.search.byId(123);
const { data } = await order.search.search({ email: 'customer@example.com', valid_order: 1 });
const added = await order.create.add({
    user_id: 0,
    status_id: 1,
    currency: 'EUR',
    delivery_id: 1,
    site_id: 1,
    payment_method_id: 1,
    user_order_detail: [{ event_id: 12, product_id: 34, product_price: 20, quantity: 2 }],
});
await order.create.updatePaymentStatus(added.id, { status_id: 4, payment_method_id: 1 });
const key = await order.renewals.renewKey('customer@example.com');
```

`order.search` (`OrderSearch`):

| Method                                                      | Endpoint                                                  |
| ----------------------------------------------------------- | --------------------------------------------------------- |
| `search(params?, page = 1, limit = 20, order = 'id', dir?)` | `POST /private/order/search/{page}/{limit}/{order}/{dir}` |
| `byId(orderId)` → one `OrderResponse`                       | `GET /private/order/search/id/{orderId}`                  |
| `byEmail(email)`                                            | `GET /private/order/search/email/{email}`                 |
| `byEvent(eventId)` / `byProduct(productId)`                 | `GET /private/order/search/event\|product/{id}`           |
| `byDate(start, end)`                                        | `GET /private/order/search/date/{Y-m-d}/{Y-m-d}`          |
| `summary(params)`                                           | `POST /private/order/search/summary`                      |

`order.create` (`OrderCreating`):

| Method                                      | Endpoint                                            |
| ------------------------------------------- | --------------------------------------------------- |
| `add(order)`                                | `POST /private/order/add`                           |
| `update(orderId, data)` → `{ updated, id }` | `POST /private/order/update/{orderId}`              |
| `addToCart(orderUuid, items)`               | `POST /private/order/cart/{orderUuid}`              |
| `updateCart(orderUuid, items)`              | `PATCH /private/order/cart/{orderUuid}`             |
| `removeFromCart(orderUuid, orderDetailId)`  | `DELETE /private/order/cart/{orderUuid}`            |
| `updateHandlingFee(orderId, data)`          | `POST /private/order/updatehandling/{orderId}`      |
| `updatePaymentStatus(orderId, data)`        | `POST /private/order/updatepaymentstatus/{orderId}` |

`order.renewals` (`OrderRenewals`), for the embed code's renewals:

| Method                                                                | Endpoint                                                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------ |
| `previous(email, page = 1, limit = 20, order = 'id')`                 | `GET /private/order/previous/{email}/{page}/{limit}/{order}` |
| `previousByEvent(email, eventId, page = 1, limit = 20, order = 'id')` | `GET /private/order/previousevent/{email}/{eventId}/…`       |
| `renewKey(email)` → `string`                                          | `GET /private/order/renew/{email}`                           |
| `renewKeyByEvent(email, eventId, forceCheckout = false)` → `string`   | `GET /private/order/renewevent/{email}/{eventId}[/1]`        |

- Order methods need `timeZone`, like `Events`. `Date` values are sent in it: search dates
  (`start_date`, `end_date`, `updated_since`, `byDate`) as `Y-m-d`, and `order_date_time` when
  adding or updating as `Y-m-d H:i`.
- `add`, `update` and `updatePaymentStatus` wrap the data as `{ order: [ … ] }`, and the cart
  methods as `{ order: { user_order_detail: [ … ] } }`, for you. They return the single result.
- Responses are converted like events: amounts become `Money`, dates become `Date | null`, and
  numbers and flags sent as strings become numbers and booleans. Barcodes and payment references
  stay strings, and payment intent amounts (`PaymentIntentAmount`) stay in minor units.
- `Money` uses the configured currency, except for previous orders, which carry their own
  `currency` (`STG` is read as `GBP`), and `add`, which uses the order's `currency`.
- For a Stripe payment intent, FT Instalments or Event Category Subscriptions, call
  `updatePaymentStatus` with `paymentintent: '1'`.
- The cart methods return the API's response as it is: a list of the changes made, then the
  order (`id`, `order_uuid`, `order_token`).

### IDs and other URL values

IDs (`customerId`, `accountId`, `addressId`, `eventId`, `orderId`, `productId`), `page` and `limit`
must be non-negative integers, as a number or a numeric string such as `'123'`. Other values in the
URL (`order`, `dir`, email addresses and order UUIDs) are URL-encoded and can't be empty, `.` or
`..`. Anything else throws before a request is sent, so input taken from a URL or form can't change
which endpoint is called.

### Responses

- List methods return `{ data, currentpage, limit, total }`. `current_page` from the API is
  renamed to `currentpage`, and paging fields sent as strings are converted to numbers.
- The API sometimes sends numbers and flags as strings (`"1"`, `"0"`). On events, products and
  entry data the SDK converts the documented numeric fields to numbers and the flags
  (`featured`, `valid`, `archived`, `mandatory`) to booleans: `true`, `1` and `"1"` are true,
  anything else is false. `show_date` is left as the API sends it.
- Other private methods return the API's `data` object directly, or the single result described
  above.
- Monetary fields on events and products (`discount`, `prebook_fee`, `price`, `cost`, `vat`)
  are `Money` instances: use `.amount` for the number or `.format()` for a currency string such
  as `£1.50`. See [Money](#money).

### Money

Amounts are formatted as GBP in the `en-GB` locale unless you set `currency` (an ISO 4217 code
such as `EUR`) and/or `locale` (a BCP 47 tag such as `en-IE` or `de-DE`):

```ts
const events = new Events({ currency: 'EUR', locale: 'en-IE' });
// event.discount.format() → '€1.50'
```

An invalid currency or locale throws a `RangeError` before the request is sent. `Money` values
expose `.amount`, `.currency` and `.locale`, and you can create your own with
`new Money(12.5, { currency: 'EUR' })`.

### Dates and time zones

The API sends date-times without a time zone, e.g. `"2026-10-20 19:00:00"`. They're in the
time zone set for your account in the Future Ticketing dashboard, so you must tell the SDK which
zone that is. There's no default, because a wrong guess would silently shift every date.

Set `FUTURE_TICKETING_TIMEZONE` (or the `timeZone` option) to the dashboard's zone as an IANA
name:

```sh
FUTURE_TICKETING_TIMEZONE=Europe/Dublin
```

The SDK then reads response date-times as local time in that zone, and formats `Date`s for
searches in it too. The results are the same wherever your code runs, including on Cloudflare
Workers, which always run in UTC.

- `Events` and `Order` methods throw before sending any request if the zone is missing or isn't a
  recognised IANA name. Clients that don't deal with dates, such as `AccountPublic`, don't need
  it.
- Event date fields (`datetime`, `open_sales_datetime`, `close_sales_datetime`,
  `close_postage_datetime`, `prebook_*_datetime`) and `stile[].group_date` are `Date` objects,
  or `null` when the API sends no usable date (empty or `0000-00-00`).
- To display a date in the venue's local time, format it with the same zone:
  `event.datetime?.toLocaleString('en-IE', { timeZone: env.FUTURE_TICKETING_TIMEZONE })`.

### Errors

When the API returns an error, methods throw a `FutureTicketingError`. That happens on a
non-2xx status, a response body that isn't JSON, or a body with `ok: false`. It has:

- `message`: the API's `message`, or the HTTP status;
- `status`: the HTTP status, e.g. `401` (no valid API key), `402` (valid request that failed),
  `404`, `429` (too many requests) or `5xx`;
- `body`: the parsed JSON body, or the raw text when it isn't JSON.

```ts
import { FutureTicketingError } from '@prolificjones82/future-ticketing-js';

try {
    await account.getCustomerAddress('10', '11');
} catch (error) {
    if (error instanceof FutureTicketingError && error.status === 404) {
        // not found
    }
    throw error;
}
```

A request that reaches the [`timeout`](#timeouts-and-cancelling) throws a `FutureTicketingError`
with `status` `0` and no `body`. The SDK doesn't retry failed requests, including `429`s. Errors
from the access token request have the API key and private key removed from the message, and carry
no `body`.

Methods throw a plain `Error` before sending a request when a required setting is missing from
both the config and the environment, or when an ID, page number, limit or other URL value is
invalid (see [IDs and other URL values](#ids-and-other-url-values)). `Events` methods throw a
`RangeError` when the time zone, currency or locale isn't valid. Network failures are thrown as
`fetch` reports them.

### Known issues

Some endpoints don't yet match the
[Future Ticketing API documentation](https://external.futureticketing.ie/v1/), and the SDK hasn't
been tested against the live API. See [TODO.md](TODO.md) for the details.

## Development

```sh
npm install
npm run build          # compile src/ to dist/
npm start              # compile in watch mode
npm test               # build, then run the tests with Node's built-in test runner
npm run check          # type check
npm run lint:package   # check the package's exports and types with publint and attw
npm run format         # format with Prettier (format:check to verify)
```

### Releasing

```sh
npm run release -- --dry-run   # rehearse: run every check, pick a version, npm publish --dry-run
npm run release                # release for real
```

The release script must be run from an up-to-date, clean `main` branch while logged in to npm
(`npm login`) and the GitHub CLI (`gh auth login`). It runs the type check, format check, tests
and package lint, then asks which version to release, offering the next prerelease or stable
version (and the current version if it isn't on npm yet). It then moves the entries under
`## [Unreleased]` in `CHANGELOG.md` to a new `## [X.Y.Z] - YYYY-MM-DD` section, commits that
with the version bump as `Release vX.Y.Z`, tags it `vX.Y.Z`, publishes to npm (prereleases under
their id, e.g. `alpha`, stable versions under `latest`), pushes the commit and tag, and creates a
GitHub release for the tag with that changelog section as its notes (marked as a pre-release
for prerelease versions). It stops if there's nothing under `## [Unreleased]`, so add changelog
entries as you go. If only the GitHub release fails, it prints the `gh` command to finish by
hand.

The entry point is `src/index.ts`; build output goes to `dist/`. All relative imports in `src/`
must end in `.js` so the built package loads in plain Node.js.

See [CHANGELOG.md](CHANGELOG.md) for release notes.

## License

GPL-3.0-or-later
