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
    /** Where access tokens are cached. Defaults to a process-wide in-memory store. */
    tokenStore?: TokenStore;
};
