import { FutureTicketingRequest } from '../Request/FutureTicketingRequest';
import { ConnectionInterface } from './Interface/ConnectionInterface';

export abstract class Client implements ConnectionInterface {
    private baseUrl: string;
    private version: string;
    private headers: HeadersInit;

    constructor(headers: HeadersInit | null) {
        const baseUrl = (
            globalThis as typeof globalThis & {
                process?: { env?: Record<string, string | undefined> };
            }
        ).process?.env?.FUTURE_TICKETING_BASE_URL;

        if (!baseUrl) {
            throw new Error('FUTURE_TICKETING_BASE_URL environment variable is required.');
        }

        const apiVersion = (
            globalThis as typeof globalThis & {
                process?: { env?: Record<string, string | undefined> };
            }
        ).process?.env?.FUTURE_TICKETING_VERSION;

        if (!apiVersion) {
            throw new Error('FUTURE_TICKETING_VERSION environment variable is required.');
        }

        this.baseUrl = baseUrl;
        this.version = apiVersion;
        this.headers = {
            'Cache-Control': 'no-cache',
            'Content-Type': 'application/json',
        } as HeadersInit;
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
     * Get value of headers
     * @returns HeadersInit
     */
    getHeaders(): HeadersInit {
        return this.headers;
    }

    setHeaders(headers: HeadersInit): HeadersInit {
        return this.mergeHeaders(this.headers, headers);
    }

    /**
     * Get Api Key string
     * @returns string
     * @throws Error
     */
    getApiKey(): string {
        const apiKey = (
            globalThis as typeof globalThis & {
                process?: { env?: Record<string, string | undefined> };
            }
        ).process?.env?.FUTURE_TICKETING_API_KEY;

        if (!apiKey) {
            throw new Error('FUTURE_TICKETING_API_KEY environment variable is required.');
        }

        return apiKey;
    }

    getClientUUID(): string {
        const clientUUID = (
            globalThis as typeof globalThis & {
                process?: { env?: Record<string, string | undefined> };
            }
        ).process?.env?.FUTURE_TICKETING_CLIENT_UUID;

        if (!clientUUID) {
            throw new Error('FUTURE_TICKETING_CLIENT_UUID environment variable is required.');
        }

        return clientUUID;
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

        if (req) params.body = JSON.stringify(req);

        const requestPath = path.startsWith('/') ? path.slice(1) : path;
        const request = await fetch(`${this.baseUrl}/${this.version}/${requestPath}`, params);
        const response = await request.json();

        if (response.ok) {
            throw new Error(response.message || 'Unknown API Error');
        }

        return response as T;
    }
}
