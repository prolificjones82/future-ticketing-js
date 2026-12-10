import { FutureTicketingRequest } from '../Request/FutureTicketingRequest.js';
import { ClientConfig } from './ClientConfig.js';
import { ConnectionInterface } from './Interface/ConnectionInterface.js';
import { FutureTicketingError } from './FutureTicketingError.js';
import { assertTimeZone } from '../Functions.js';
import { MoneyFormat, resolveMoneyFormat } from '../Types/Money.js';

type ConfigKey = Exclude<keyof ClientConfig, 'headers' | 'tokenStore'>;

const ENV_NAMES: Record<ConfigKey, string> = {
    baseUrl: 'FUTURE_TICKETING_BASE_URL',
    version: 'FUTURE_TICKETING_VERSION',
    apiKey: 'FUTURE_TICKETING_API_KEY',
    privateKey: 'FUTURE_TICKETING_PRIVATE_KEY',
    clientUUID: 'FUTURE_TICKETING_CLIENT_UUID',
    timeZone: 'FUTURE_TICKETING_TIMEZONE',
    currency: 'FUTURE_TICKETING_CURRENCY',
    locale: 'FUTURE_TICKETING_LOCALE',
};

export abstract class Client implements ConnectionInterface {
    protected readonly config: ClientConfig;
    private baseUrl: string;
    private version: string;
    private headers: HeadersInit;

    /**
     * @param config ClientConfig | null Values not given fall back to FUTURE_TICKETING_* env vars
     */
    constructor(config: ClientConfig | null = null) {
        this.config = config ?? {};
        this.baseUrl = this.requireConfig('baseUrl');
        this.version = this.requireConfig('version');
        this.headers = this.mergeHeaders(
            {
                'Cache-Control': 'no-cache',
                'Content-Type': 'application/json',
            },
            this.config.headers ?? {},
        );
    }

    /**
     * Read a config value, falling back to its environment variable
     * @param key ConfigKey
     * @returns string
     * @throws Error
     */
    protected requireConfig(key: ConfigKey): string {
        const value = this.optionalConfig(key);

        if (!value) {
            throw new Error(`Missing "${key}" config or ${ENV_NAMES[key]} environment variable.`);
        }

        return value;
    }

    /**
     * Read a config value, falling back to its environment variable
     * @param key ConfigKey
     * @returns string | undefined, when neither is set (or either is empty)
     */
    protected optionalConfig(key: ConfigKey): string | undefined {
        const value =
            this.config[key] ??
            (
                globalThis as typeof globalThis & {
                    process?: { env?: Record<string, string | undefined> };
                }
            ).process?.env?.[ENV_NAMES[key]];

        return value || undefined;
    }

    /**
     * Get value of baseUrl
     * @returns string
     */
    getBaseUrl(): string {
        return this.baseUrl;
    }

    /**
     * Get value of version
     * @returns string
     */
    getVersion(): string {
        return this.version;
    }

    /**
     * Get the IANA time zone the API's date-times are in (set in the Future Ticketing dashboard)
     * @returns string
     * @throws Error when missing, RangeError when not a recognised time zone
     */
    getTimeZone(): string {
        const timeZone = this.requireConfig('timeZone');
        assertTimeZone(timeZone);
        return timeZone;
    }

    /**
     * Get the currency (default GBP) and locale (default en-GB) used to format money values
     * @returns Required<MoneyFormat>
     * @throws RangeError when the currency code or locale isn't valid
     */
    getMoneyFormat(): Required<MoneyFormat> {
        return resolveMoneyFormat({
            currency: this.optionalConfig('currency'),
            locale: this.optionalConfig('locale'),
        });
    }

    /**
     * Get value of headers
     * @returns HeadersInit
     */
    getHeaders(): HeadersInit {
        return this.headers;
    }

    setHeaders(headers: HeadersInit): HeadersInit {
        this.headers = this.mergeHeaders(this.headers, headers);
        return this.headers;
    }

    /**
     * Get Api Key string
     * @returns string
     * @throws Error
     */
    getApiKey(): string {
        return this.requireConfig('apiKey');
    }

    getClientUUID(): string {
        return this.requireConfig('clientUUID');
    }

    /**
     * Merge multiple header arrays together
     * @param sources HeadersInit[]
     * @returns Headers
     */
    mergeHeaders(...sources: HeadersInit[]) {
        let result = new Headers();

        for (let headersInit of sources) {
            let headers = new Headers(headersInit);

            for (let [key, value] of headers.entries()) {
                result.set(key, value);
            }
        }

        return result;
    }

    /**
     * Make API Request
     * @param method string
     * @param path string
     * @param data FutureTicketingRequest<RT> | null
     * @param headers HeadersInit
     * @returns T
     */
    async makeRequest<T>(
        method: string,
        path: string,
        req?: FutureTicketingRequest | null,
        headers?: HeadersInit,
    ): Promise<T> {
        const requestHeaders = this.mergeHeaders(this.headers, headers ?? {});
        const params: RequestInit = {
            method,
            headers: requestHeaders,
        };

        if (method.toLowerCase() !== 'get' && req) params.body = JSON.stringify(req);

        const requestPath = path.startsWith('/') ? path.slice(1) : path;
        const request = await fetch(`${this.baseUrl}/${this.version}/${requestPath}`, params);

        return (await this.parseResponse(request)) as T;
    }

    /**
     * Parse an API response body, throwing on HTTP errors, non-JSON bodies and `ok: false`
     * @param request Response
     * @returns any
     * @throws FutureTicketingError
     */
    protected async parseResponse(request: Response): Promise<any> {
        const text = await request.text();
        let response: any;

        try {
            response = text === '' ? null : JSON.parse(text);
        } catch {
            throw new FutureTicketingError(
                request.ok
                    ? `Future Ticketing API returned a non-JSON response (HTTP ${request.status})`
                    : `Future Ticketing API request failed (HTTP ${request.status})`,
                request.status,
                text,
            );
        }

        if (!request.ok) {
            throw new FutureTicketingError(
                response?.message || `Future Ticketing API request failed (HTTP ${request.status})`,
                request.status,
                response,
            );
        }

        if (response?.ok === false) {
            throw new FutureTicketingError(
                response.message || 'Unknown API Error',
                request.status,
                response,
            );
        }

        return response;
    }
}
