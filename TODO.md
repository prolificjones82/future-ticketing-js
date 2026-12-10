# TODO

## Before the first release

- [x] Merge `develop` into `main`, then rehearse with `npm run release -- --dry-run` before
      running `npm run release`. The real release path (bump commit, tag, publish, push) hasn't
      been run yet.
- [x] Add `FUTURE_TICKETING_TIMEZONE` to consuming projects' `.env` files and Cloudflare Worker
      variables. `Events` throws without it.

## Mismatches with the API docs

From the docs at <https://external.futureticketing.ie/v1/> (the content is loaded from
`https://external.futureticketing.ie/template/v1/readme.md`). The docs' samples look old, so
check each fix against the live API before relying on it.

### Account

- [x] Account methods match the docs: `addCustomerAddress` sends `POST`; address requests use
      `AddressRequest` / `UpdateAddressRequest` (country as an ID); `updateCustomerAddress` wraps
      the address in `accountaddress`; single results are unwrapped from their arrays with
      numeric IDs; `current_page` is normalised to `currentpage`; `UpdateCustomerRequest` uses
      `first_name` / `second_name`; `changePassword` returns `{ sent }`; `loginCustomer`
      returns `CustomerLoginResponse` with `account_id`.
- [ ] Check these against the live API, in particular whether `updateCustomerAddress` accepts
      the `accountaddress` wrapping (the docs' text says it does, their sample sends it flat),
      and whether `update_active_order` belongs inside the address or next to `accountaddress`.

### Events

- [ ] `getEvent` calls `GET /private/event/get/{id}`, which isn't in the docs. The
      `{ event, event_product, stile }` shape it expects belongs to the documented
      `GET /private/event/entry/{id}` (an event's scanning and entry figures). Find out which
      endpoint was intended, then rename the method or change its path.
- [ ] The search date formats are the wrong way round. The docs list `start_date`, `end_date`
      and `close_sales_date` as date-times (their sample sends `Y-m-d H:i`), and
      `updated_since` as a date (`YYYY-MM-DD`). `toEventSearchBody` sends the first three as
      dates and `updated_since` as a date-time.
- [ ] The docs list `datetime`, `open_sales_datetime`, `close_sales_datetime` and
      `close_postage_datetime` as required. Once the live API confirms they're always set,
      tighten them from `Date | null` to `Date`. The `prebook_*` fields aren't documented.
- [ ] The response samples send numbers and booleans as strings (`"id": "1"`,
      `"valid": "0"`, `"limit": "1"`, `"total": "145"`). If the live API does this, the types are
      wrong, and `isPaginatedResponse` (which needs numeric `limit` / `total`) fails for event
      lists too. Check this first, because the paging fixes above depend on it.

### Auth and errors

- [ ] The token endpoint is documented as `/oauth/token/{apikey}/{privatekey}`, with no `/v1/`.
      The SDK calls `/v1/oauth/token/...`. Check which paths the API accepts.
- [ ] The token response is documented as `{ token }` only, with no `expire`. (The
      `2023-02-12T15:19:21+00:00` example is from customer login.) Without `expire`,
      `expiresAt` is `NaN`, so a new token is requested on every call. The docs say tokens
      "auto expire after 45 minutes of non usage". If `expire` is missing, fall back to the
      JWT's `exp` claim, or a fixed lifetime safely under 45 minutes.
- [ ] Errors use HTTP statuses 400, 401, 402 ("valid but failed"), 404, 429 and 5xx. Error
      bodies vary: `message`, `error`, `code` or `not_added`. `ok: false` isn't documented,
      though checking for it does no harm. Throw a `FutureTicketingError` that carries `status`
      and the parsed body, so callers can tell 401, 404 and 429 apart. Consider retrying 429
      responses with backoff.

### Currency

- [ ] Order responses include `currency` (for example `"EUR"`), but events and products don't,
      so the configured currency is still needed for them. One sample uses `"STG"`, which isn't
      an ISO code. When order endpoints are added, build `Money` from the order's own currency
      and map `STG` to `GBP`.

## Security

- [x] Validate IDs in URL paths (`numericPathSegment` / `pathSegment` in `Functions.ts`), so user
      input such as `../x` or `a?b=c` can't change which endpoint is called.
- [x] The token request has to put the API key and private key in the URL path
      (`/oauth/token/{apiKey}/{privateKey}`); the API offers no alternative. The SDK encodes them
      and redacts them from token request errors. Consuming apps must not log outgoing request
      URLs.
- [ ] Pin GitHub Actions in `.github/workflows/ci.yml` to commit SHAs instead of version tags.

## Bugs and rough edges

- [x] `Client.makeRequest` (used by `AccountPublic`) no longer sends a body on GET requests
      (any method case), which made `fetch` throw.
- [x] `AccountPublic` methods no longer mutate the caller's request object; `client_uuid` is
      added to a copy.
- [ ] `OrderEvent` is `keyof EventSearchParams`, so `listEvents` can be ordered by filter names
      like `voucher_code`. The docs say the order is one of the event attributes, ascending only:
      `id`, `internal_id`, `name`, `description`, `datetime`, `featured`, `discount`,
      `open_sales_datetime`, `close_sales_datetime`, `close_postage_datetime`, `eticket_content`,
      `ticket_content`, `allow_eticket`, `show_date`, `sales_closed_text`, `max_ticket` and
      `valid`. The current default, `start_date`, isn't one of them. The docs' example uses
      `datetime`, and the API's own default order is by event ID.
- [x] The token cache key now includes the base URL, so the same API key against two base URLs
      (e.g. staging and live) no longer shares a token.
- [x] Tokens are refreshed 120 seconds before they expire, so one can't expire partway through a
      request.
- [x] `Money` formats in a configurable currency and locale (`currency` / `locale` options,
      default GBP / en-GB). Amounts stay floating-point, since `Money` does no arithmetic.

## API surface

- [ ] Export the request and response types (`EventSearchParams`, `EventResponse`,
      `SingleEventResponse`, `PaginatedResponse`, `CustomerAddress`, etc.) from `src/index.ts`, so
      consumers can type their own code.

## Tooling

- [ ] Add a GitHub Action that publishes to npm on release, with provenance.
- [ ] Remove the unused `FUTURE_TICKETING_PUBLIC_KEY` from `.env`, or use it.
- [x] Decide whether `CLAUDE.md` should be committed (it's currently gitignored).

## Not yet tested in practice

- [ ] Against the live Future Ticketing API.
- [ ] In a SvelteKit app, both `vite dev` and a Cloudflare Workers build.
- [ ] The README's Workers KV `tokenStore` example, against real `KVNamespace` types.
