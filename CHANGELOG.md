# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Docblocks on the resource classes and their methods link to the matching section of the
  Future Ticketing API docs (`@see`), so editors show the link on hover.

### Changed

- `Account.updateCustomerAccount`, the customer address methods (`listCustomerAddresses`,
  `getCustomerAddress`, `addCustomerAddress`, `updateCustomerAddress`) and `Events.getEvent`
  take IDs as `number | string`, like the newer methods. Strings still work.

## [1.0.0-alpha.5] - 2026-12-10

### Changed

- Package keywords describe what the SDK covers, using hyphenated forms
  (`future-ticketing`, `api-client`) in place of the spaced ones.

## [1.0.0-alpha.4] - 2026-12-10

### Added

- `Account`: `listCustomerAccounts`, `searchCustomerAccounts`, `getCustomerAccount`,
  `addCustomerAccount`, `updateCustomerCategories`, `listActiveTickets`, `checkTicketTransfer`,
  `listRewards`, `checkAccountStatus` and `anonymiseCustomer`. Customer accounts are returned
  without the `password` hash the API sends.
- `Events`: `getEventEntry`, `getEventTicketEntry`, `listEventGroups`, `listEventCategoryTypes`,
  `listEventCategories` and `getEventTransferSummary`.
- Orders: `Order` groups `OrderSearch` (`order.search`: `search`, `byId`, `byEmail`, `byEvent`,
  `byProduct`, `byDate`, `summary`), `OrderCreating` (`order.create`: `add`, `update`, the cart
  methods, `updateHandlingFee`, `updatePaymentStatus`) and `OrderRenewals` (`order.renewals`:
  `previous`, `previousByEvent`, `renewKey`, `renewKeyByEvent`). Each can also be used on its
  own. Responses are converted like events (`Money`, `Date | null`, numbers and flags), and
  previous orders use their own currency (`STG` read as `GBP`). Order methods need `timeZone`.
- `currencyFromApi()`, which reads a currency code the API sends, mapping `STG` to `GBP`.
- `PrivateClient.makeRawRequest()` (protected), for responses that have a `data` key next to
  other fields.
- `npm run release` also creates a GitHub release for the new tag, with the version's
  changelog section as its notes, marked as a pre-release for prerelease versions. It needs the
  GitHub CLI (`gh`) to be logged in, and checks that before running anything.

### Fixed

- HTTP methods are sent in upper case. Methods were lowercased, and `fetch` only upper-cases some
  methods itself (not `PATCH`), so a `PATCH` request would have been sent as `patch`, which
  servers can reject.

## [1.0.0-alpha.3] - 2026-12-10

### Added

- `timeout` config option / `FUTURE_TICKETING_TIMEOUT` environment variable (milliseconds, no
  default). A request that takes longer, including reading its response, is aborted and throws
  a `FutureTicketingError` with `status` `0`. An invalid value throws when the client is
  created.
- `signal` config option: an `AbortSignal` (e.g. SvelteKit's `request.signal`) that cancels
  requests when it aborts. Its reason is rethrown unchanged.
- `npm run release` moves the changelog's `## [Unreleased]` entries under a new
  `## [X.Y.Z] - YYYY-MM-DD` heading and includes `CHANGELOG.md` in the release commit. It stops
  if there are no unreleased entries. The changelog now has sections for `1.0.0-alpha.1` and
  `1.0.0-alpha.2`.
- The request and response types are exported from the package (`EventSearchParams`,
  `EventResponse`, `SingleEventResponse`, `PaginatedResponse`, `CustomerAddress`,
  `AddressRequest`, `UpdateCustomerRequest`, etc.), so apps can use them in their own code.
- `FutureTicketingError`, thrown for API errors (non-2xx status, non-JSON body or `ok: false`).
  It extends `Error` and adds `status` (the HTTP status) and `body` (the parsed JSON body, or
  the raw text), so callers can tell e.g. `401`, `404` and `429` apart.
- `currency` and `locale` config options / `FUTURE_TICKETING_CURRENCY` and
  `FUTURE_TICKETING_LOCALE` environment variables (default `GBP` and `en-GB`), used to format
  `Money` values. `Money` takes them as an optional second argument
  (`new Money(amount, { currency, locale })`) and exposes `.currency` and `.locale`. An invalid
  currency or locale throws a `RangeError` before any request is sent.

### Changed

- The access token is requested from `{baseUrl}/oauth/token/...` as documented, instead of
  `{baseUrl}/{version}/oauth/token/...`.
- **Breaking:** `Account` methods now match the Future Ticketing API docs:
    - `addCustomerAddress` sends `POST` (was `PUT`), and `updateCustomerAddress` wraps the
      address as `{ accountaddress: [address] }`.
    - Both take a new `AddressRequest` / `UpdateAddressRequest` (`address1`, `country` as a
      country ID, optional `name`, `county`, etc.) instead of the response-shaped
      `CustomerAddress`.
    - `getCustomerAddress` returns a single `CustomerAddress` (was `{ data: CustomerAddress[] }`)
      and throws if none is returned. `addCustomerAddress` returns
      `{ added, id, data: { id, uuid } }`, and `updateCustomerAccount` /
      `updateCustomerAddress` return `{ updated, id }`, with `id` as a number.
    - `UpdateCustomerRequest` uses `first_name` / `second_name` (was `firstName` / `lastName`),
      every field is optional, and it adds the other documented account fields.
    - `changePassword` is typed as returning `{ sent }` (was `{ reset }`).
    - `loginCustomer` returns `CustomerLoginResponse`, which includes `account_id`.
    - `CustomerAddress.uuid` is optional, since address lists don't include it.
- Paginated responses that use `current_page` (e.g. address lists) are normalised to
  `currentpage`, so the paging fields are no longer dropped.
- IDs, page numbers and limits in URL paths must be non-negative integers (as a number or
  numeric string), and other path values are URL-encoded. Anything else throws before a
  request is sent, so caller input like `../x` can't change which endpoint is called.
- Errors from the access token request have the API key and private key redacted.

### Fixed

- Numbers and flags that the API sends as strings (e.g. `"id": "1"`, `"valid": "0"`) are
  converted on events, products and entry data, so `valid: "0"` no longer reads as true. Paging
  fields sent as strings (`"limit": "1"`, `"total": "145"`) are converted too, so event lists
  keep their paging fields. `show_date` is now typed `string | number` and left as sent.
- Event search dates now use the formats in the API docs: `start_date`, `end_date` and
  `close_sales_date` are sent as date-times (`Y-m-d H:i`, previously dates), and
  `updated_since` as a date (`Y-m-d`, previously a date-time).
- Cached access tokens are refreshed 120 seconds before they expire, so a token can't expire
  partway through a request.
- Cached access tokens are now kept separately for each base URL as well as each API key
  (store key `ftToken:<baseUrl>:<apiKey>`), so the same API key used against staging and live
  no longer shares a token. A custom `tokenStore` (e.g. Workers KV) will request one new token
  after upgrading, because the old key is no longer read.
- `AccountPublic` methods no longer add `client_uuid` to the request object you pass in. They
  send a copy with it filled in instead.
- Public client `GET` requests (`Client.makeRequest`) no longer send a request body, in any
  method case. `fetch` throws when a `GET` request has a body.

## [1.0.0-alpha.2] - 2026-12-10

### Added

- `timeZone` config option / `FUTURE_TICKETING_TIMEZONE` environment variable: the IANA time
  zone set in the Future Ticketing dashboard, which the API's date-times are in. It has no
  default and is required by `Events`, whose methods throw before sending a request if it's
  missing or invalid.

### Fixed

- **Breaking:** `updateCustomerAddress(accountId, addressId, address)` now takes the address and
  sends it with a `PUT` request. Previously it sent a `GET` with no address data.
- **Breaking:** event date fields (`datetime`, `open_sales_datetime`, `close_sales_datetime`,
  `close_postage_datetime`, `prebook_start_datetime`, `prebook_end_datetime`,
  `prebook_expiry_datetime`) and `stile[].group_date` are now real `Date` objects, converted
  from the API's strings in the configured time zone. They were typed as `Date` but were
  actually strings. They are now typed `Date | null`, and are `null` for empty or `0000-00-00`
  values.
- `Date` values in event searches are now formatted in the configured time zone instead of the
  server's local time zone, so results no longer differ between servers (e.g. Cloudflare Workers
  run in UTC).

## [1.0.0-alpha.1] - 2026-12-10

### Added

- `ClientConfig`: clients now accept `baseUrl`, `version`, `apiKey`, `privateKey`,
  `clientUUID`, `headers` and `tokenStore` in the constructor. Any value not given falls
  back to its `FUTURE_TICKETING_*` environment variable, so existing setups keep working.
  This allows use on Cloudflare Workers and other runtimes where `process.env` isn't
  populated (e.g. pass values from SvelteKit's `$env/dynamic/private`).
- `TokenStore` interface and `MemoryTokenStore` for caching API access tokens. Pass a custom
  `tokenStore` (e.g. backed by Workers KV) to share one token across server instances.
- `PrivateClient.clearTokenCache()` to clear the default in-memory token cache.
- Declaration maps and source maps, with `src/` included in the package so editors can jump to
  the TypeScript source.
- `prepare` script, so the package is built when installed from a Git repository.
- `lint:package` script (publint and Are the Types Wrong?), also run in CI.
- `release` script (`npm run release`): checks, tests and builds, asks which version to release,
  commits and tags the bump, publishes to npm under the matching dist-tag and pushes. Supports
  `--dry-run`. `prepublishOnly` also runs the tests before any publish.

### Changed

- **Breaking:** the package is renamed to `@prolificjones82/future-ticketing-js` and is
  published to npm.
- **Breaking:** requires Node.js 22 or later.
- The `exports` map uses the `default` condition instead of `import`, and also exposes
  `./package.json`. The package is marked `sideEffects: false`.
- **Breaking:** `generateAuthHeaders()` is now async and returns `Promise<void>`. Code that
  calls or overrides it must `await` it.
- **Breaking:** access tokens are no longer stored in `sessionStorage`. By default they are
  cached in memory, shared by every client in the same process / isolate and keyed by API
  key, until they expire.
- **Breaking:** the constructor's first argument is now a `ClientConfig` object instead of
  `HeadersInit` (which was previously ignored). Pass headers as `{ headers }`.
- API errors are now detected from the HTTP status: a non-2xx response throws with the API's
  `message` (or the status code), a non-JSON body throws a clear error, and a JSON body with
  `ok: false` throws. Previously a body with a truthy `ok` field threw.
- Missing configuration errors now name both the config key and the environment variable.

### Removed

- **Breaking:** the `TOKEN_EXPIRY_SESSION_KEY` constant, which is no longer used now that tokens
  aren't stored in `sessionStorage`.

### Fixed

- The built package can now be imported in plain Node.js and other runtimes that load ES modules
  directly (e.g. Vite's SSR dev server). Previously `dist/` contained extensionless and
  directory imports, which failed with `ERR_UNSUPPORTED_DIR_IMPORT`.
- Private API calls now send the `Authorization: Bearer <token>` header. Previously the
  token was never awaited and the header was never stored, so requests went out
  unauthenticated.
- A valid cached access token is now reused instead of a new one being requested on every
  call.
- Token expiry now keeps the full date and time instead of only the date.
- Private clients now work in server runtimes (Node.js, Cloudflare Workers), which have no
  `sessionStorage`.
