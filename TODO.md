# TODO

API docs: <https://external.futureticketing.ie/v1/> (the content is loaded from
`https://external.futureticketing.ie/template/v1/readme.md`). The docs' samples look old, so
check changes against the live API before relying on them.

## Release

- [ ] Merge `main` back into `develop`. The `v1.0.0-alpha.2` version bump (`bb454da`) is only on
      `main`, so `develop`'s `package.json` still says `1.0.0-alpha.1`, which will likely
      conflict at the next merge.
- [ ] Give `CHANGELOG.md` version sections. Everything is under "Unreleased", including what
      shipped in `1.0.0-alpha.1` and `1.0.0-alpha.2`. Add headings for those, and have
      `scripts/release.js` move "Unreleased" under the new version heading when releasing.
- [ ] Release the 20+ commits on `develop` since `1.0.0-alpha.2` as `1.0.0-alpha.3`. They
      include breaking changes: the `Account` request and response types, the event search date
      formats and `FutureTicketingError`.

## Client

- [ ] Add a request timeout. A hung `fetch` waits forever, which on Cloudflare Workers uses up
      the request's time limit. Add an optional `timeout` (and / or `signal`) to `ClientConfig`
      and pass an `AbortSignal` to `fetch`.

## Events

- [ ] `OrderEvent` is `keyof EventSearchParams`, so `listEvents` can be ordered by filter names
      like `voucher_code`. The docs say the order is one of the event attributes, ascending only:
      `id`, `internal_id`, `name`, `description`, `datetime`, `featured`, `discount`,
      `open_sales_datetime`, `close_sales_datetime`, `close_postage_datetime`, `eticket_content`,
      `ticket_content`, `allow_eticket`, `show_date`, `sales_closed_text`, `max_ticket` and
      `valid`. The current default, `start_date`, isn't one of them. The docs' example uses
      `datetime`, and the API's own default order is by event ID.
- [ ] The docs list `datetime`, `open_sales_datetime`, `close_sales_datetime` and
      `close_postage_datetime` as required. Once the live API confirms they're always set,
      tighten them from `Date | null` to `Date`. The `prebook_*` fields aren't documented.

## Currency

- [ ] Order responses include `currency` (for example `"EUR"`), but events and products don't,
      so the configured currency is still needed for them. One sample uses `"STG"`, which isn't
      an ISO code. When order endpoints are added, build `Money` from the order's own currency
      and map `STG` to `GBP`.

## Tooling

- [ ] Add a GitHub Action that publishes to npm on release, with provenance.
- [ ] Remove the unused `FUTURE_TICKETING_PUBLIC_KEY` from `.env`, or use it.
- [ ] Add the `npm` ecosystem to `.github/dependabot.yml`, so devDependencies (TypeScript,
      Prettier, attw, publint) get update PRs too. It currently only watches GitHub Actions.

## Not yet tested in practice

- [ ] Against the live Future Ticketing API, in particular:
    - [ ] Whether `updateCustomerAddress` accepts the `accountaddress` wrapping (the docs' text
          says it does, their sample sends it flat), and whether `update_active_order` belongs
          inside the address or next to `accountaddress`.
    - [ ] The other `Account` changes made to match the docs: `POST` for adding an address,
          the `AddressRequest` fields, `first_name` / `second_name` on account updates, and the
          array-wrapped responses.
    - [ ] The event search date formats: `start_date`, `end_date` and `close_sales_date` as
          date-times, `schedule_generate_date` and `updated_since` as dates.
    - [ ] Whether events send numbers and flags as strings, and `show_date`'s real type.
    - [ ] The unversioned token path, `/oauth/token/{apiKey}/{privateKey}`.
- [ ] In a SvelteKit app, both `vite dev` and a Cloudflare Workers build.
- [ ] The README's Workers KV `tokenStore` example, against real `KVNamespace` types.
