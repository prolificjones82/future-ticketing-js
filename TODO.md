# TODO

## Before the first release

- [ ] Merge `develop` into `main`, then rehearse with `npm run release -- --dry-run` before
      running `npm run release`. The real release path (bump commit, tag, publish, push) hasn't
      been run yet.
- [ ] Add `FUTURE_TICKETING_TIMEZONE` to consuming projects' `.env` files and Cloudflare Worker
      variables. `Events` throws without it.

## Check against the Future Ticketing API docs

- [ ] `updateCustomerAddress` sends the address fields flat in the body, while
      `addCustomerAddress` wraps them as `{ accountaddress: [address] }`. Confirm which shape each
      endpoint expects.
- [ ] Confirm how errors are reported. `parseResponse` throws on a non-2xx status and on a body
      with `ok: false`.
- [ ] Confirm which event date fields can be empty, and tighten the ones that are always present
      from `Date | null` to `Date`.
- [ ] Check that `PrivateClient.makeRequest` unwrapping `response.data` doesn't drop fields.
      `GetCustomerAddressResponse` is typed `{ data: CustomerAddress[] }`, which only works if the
      API nests `data` twice.
- [ ] Confirm the token endpoint's `expire` format (assumed to be parseable, e.g.
      `2023-02-12T15:19:21+00:00`).

## Security

- [x] Validate IDs in URL paths (`numericPathSegment` / `pathSegment` in `Functions.ts`), so user
      input such as `../x` or `a?b=c` can't change which endpoint is called.
- [x] The token request has to put the API key and private key in the URL path
      (`/oauth/token/{apiKey}/{privateKey}`); the API offers no alternative. The SDK encodes them
      and redacts them from token request errors. Consuming apps must not log outgoing request
      URLs.
- [ ] Pin GitHub Actions in `.github/workflows/ci.yml` to commit SHAs instead of version tags.

## Bugs and rough edges

- [ ] `Client.makeRequest` (used by `AccountPublic`) sends a body on GET requests if one is
      passed, which makes `fetch` throw. `PrivateClient` already guards against this.
- [ ] `AccountPublic` methods mutate the caller's request object by adding `client_uuid`. Copy it
      instead.
- [ ] `OrderEvent` is `keyof EventSearchParams`, so `listEvents` can be ordered by filter names
      like `voucher_code`. Replace it with the API's real sort fields.
- [ ] The token cache is keyed by API key only, so the same key against two base URLs (e.g.
      staging and live) would share a token. Include the base URL in the key.
- [ ] Refresh tokens a little before they expire, so one can't expire partway through a request.
- [ ] `Money` stores amounts as floating-point numbers and always formats them as GBP. Check
      whether accounts can use other currencies (e.g. EUR).

## API surface

- [ ] Export the request and response types (`EventSearchParams`, `EventResponse`,
      `SingleEventResponse`, `PaginatedResponse`, `CustomerAddress`, etc.) from `src/index.ts`, so
      consumers can type their own code.

## Tooling

- [ ] Add a GitHub Action that publishes to npm on release, with provenance.
- [ ] Remove the unused `FUTURE_TICKETING_PUBLIC_KEY` from `.env`, or use it.
- [ ] Decide whether `CLAUDE.md` should be committed (it's currently gitignored).

## Not yet tested in practice

- [ ] Against the live Future Ticketing API.
- [ ] In a SvelteKit app, both `vite dev` and a Cloudflare Workers build.
- [ ] The README's Workers KV `tokenStore` example, against real `KVNamespace` types.
