# TODO

API docs: <https://external.futureticketing.ie/v1/> (the content is loaded from
`https://external.futureticketing.ie/template/v1/readme.md`). The docs' samples look old, so
check changes against the live API before relying on them.

## Release

- [ ] npm's `latest` dist-tag still points to `1.0.0-alpha.1`, so a plain
      `npm install @prolificjones82/future-ticketing-js` installs alpha.1. Either move it to the
      newest alpha (`npm dist-tag add @prolificjones82/future-ticketing-js@<version> latest`) or
      leave it until the first stable release and tell users to install `@alpha`.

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

## Orders

- [ ] Add the "Payment Processing" endpoints and the order extras from the API docs, e.g. as an
      `OrderPayments` class grouped into `Order`: payment start, refund, payment request check,
      check order payment status, add order comment, get / add / update extra fields, add /
      remove voucher and voucher card, cancel ticket, and insurance (quote, quote update,
      booking).

## Account and Events

- [ ] Add the "Ticket Resale" endpoints (check, request, cancel and fulfil resell) as a separate
      class.
- [ ] Add Event Registration (`POST /private/event/registration_page`), which reads waitlist /
      registration records. Events is read-only: don't add the event write endpoints (add,
      update, archive, disable, enable, add product).
- [ ] `FUTURE_TICKETING_PUBLIC_KEY` in `.env` is unused because its endpoints aren't implemented.
      The API docs only mention the public key in their introduction, as the key for calling the
      public API from a browser (CORS). Add `GET /public/event/{key}/{page}/{limit}/{order}` (and
      maybe `POST /public/login/user/{key}`) to `AccountPublic` or a new public class, sending
      the public key, read from `ClientConfig` with the env var as fallback. The docs' samples
      call the key `$apikey`, so check against the live API whether these take the public key
      or the API key.

## Tooling

- [ ] Add a GitHub Action that publishes to npm on release, with provenance.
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
    - [ ] Orders: the previous-orders-by-event path (`previousevent/{email}/{eventId}/…` from the
          docs' sample; their text says `previous/{email}/{eventId}/…`), that URL-encoded email
          addresses (`%40`) work in paths, whether the GET searches (`byEmail`, `byEvent`, …)
          also take page / limit / order, the cart edit / delete bodies, and which order fields
          the API sends as strings.
    - [ ] Accounts and events: whether the category update is `POST` (the docs' heading) or `PUT`
          (their sample), the `/private/event/category` path (the docs' sample uses
          `category_type`), and whether account search dates take `Y-m-d` (the docs' table) or
          `Y-m-d H:i` (their sample).
- [ ] In a SvelteKit app, both `vite dev` and a Cloudflare Workers build.
- [ ] The README's Workers KV `tokenStore` example, against real `KVNamespace` types.
