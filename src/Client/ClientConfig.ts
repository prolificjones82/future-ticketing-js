import { TokenStore } from './TokenStore.js';

/**
 * Client configuration. Any value not given falls back to its `FUTURE_TICKETING_*`
 * environment variable via `process.env`.
 */
export type ClientConfig = {
    /** FUTURE_TICKETING_BASE_URL */
    baseUrl?: string;
    /** FUTURE_TICKETING_VERSION */
    version?: string;
    /** FUTURE_TICKETING_API_KEY */
    apiKey?: string;
    /** FUTURE_TICKETING_PRIVATE_KEY */
    privateKey?: string;
    /** FUTURE_TICKETING_CLIENT_UUID */
    clientUUID?: string;
    /** Extra headers sent with every request */
    headers?: HeadersInit;
    /**
     * FUTURE_TICKETING_TIMEZONE. IANA time zone the API's date-times are in, as set in the
     * Future Ticketing dashboard (e.g. "Europe/Dublin"). No default. Used to turn response date
     * strings into Dates and to format Dates sent in searches.
     */
    timeZone?: string;
    /**
     * FUTURE_TICKETING_CURRENCY. ISO 4217 currency code for money values (e.g. "EUR").
     * Defaults to GBP.
     */
    currency?: string;
    /**
     * FUTURE_TICKETING_LOCALE. BCP 47 locale used to format money values (e.g. "en-IE").
     * Defaults to en-GB.
     */
    locale?: string;
    /**
     * FUTURE_TICKETING_TIMEOUT. Abort any request (including reading its response) that takes
     * longer than this many milliseconds, throwing a FutureTicketingError with status 0. No
     * default.
     */
    timeout?: number;
    /**
     * Abort requests when this signal aborts, e.g. SvelteKit's `request.signal` so API calls stop
     * when the visitor disconnects. The signal's reason (usually an AbortError) is rethrown.
     */
    signal?: AbortSignal;
    /** Where access tokens are cached. Defaults to a process-wide in-memory store. */
    tokenStore?: TokenStore;
};
