import { TOKEN_REFRESH_MARGIN_MS, TOKEN_SESSION_KEY } from '../Constants.js';
import { FutureTicketingRequest } from '../Request/FutureTicketingRequest.js';
import { Client } from './Client.js';
import { AuthInterface } from './Interface/AuthInterface.js';
import { TokenResponse } from '../Response/Types/TokenResponse.js';
import { isPaginatedResponse, normalisePagination, pathSegment } from '../Functions.js';
import { MemoryTokenStore, TokenStore } from './TokenStore.js';
import { FutureTicketingError } from './FutureTicketingError.js';

/** Shared by every PrivateClient in this process / isolate that has no custom tokenStore */
const defaultTokenStore = new MemoryTokenStore();

/**
 * @see https://external.futureticketing.ie/v1/#future-ticketing-how-to-access-private-calls-authentication
 */
export abstract class PrivateClient extends Client implements AuthInterface {
    /**
     * Clear the default in-memory token cache, forcing new tokens to be requested
     */
    static clearTokenCache(): void {
        defaultTokenStore.clear();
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
        const requestPath = path.startsWith('/') ? path.slice(1) : path;
        return this.send<T>(
            method,
            `${this.getBaseUrl()}/${this.getVersion()}/${requestPath}`,
            req,
            headers,
        );
    }

    /**
     * Like makeRequest, but return the whole response without unwrapping `data`, for endpoints
     * whose response has a `data` key alongside other fields
     */
    protected async makeRawRequest<T>(
        method: string,
        path: string,
        req?: FutureTicketingRequest | null,
    ): Promise<T> {
        const requestPath = path.startsWith('/') ? path.slice(1) : path;
        return this.send<T>(
            method,
            `${this.getBaseUrl()}/${this.getVersion()}/${requestPath}`,
            req,
            undefined,
            false,
        );
    }

    /**
     * Send a request to a full URL, parse it and (unless `unwrap` is false) unwrap `data` (see
     * makeRequest)
     */
    private async send<T>(
        method: string,
        url: string,
        req?: FutureTicketingRequest | null,
        headers?: HeadersInit,
        unwrap: boolean = true,
    ): Promise<T> {
        // fetch only upper-cases some methods itself (not e.g. PATCH), and methods are case-sensitive
        method = method.toUpperCase();
        const requestHeaders = this.mergeHeaders(this.getHeaders(), headers ?? {});
        const params: RequestInit = {
            method,
            headers: requestHeaders,
        };

        if (method !== 'GET' && req) params.body = JSON.stringify(req);

        const response = normalisePagination(await this.fetchResponse(url, params)) as {
            data?: unknown;
        } | null;

        if (unwrap && response?.data && !isPaginatedResponse(response)) {
            return response.data as T;
        }

        return response as T;
    }

    /**
     * Get Private Key value
     * @returns string
     */
    private getPrivateKey(): string {
        return this.requireConfig('privateKey');
    }

    private getTokenStore(): TokenStore {
        return this.config.tokenStore ?? defaultTokenStore;
    }

    async getAccessToken(): Promise<string | null> {
        const store = this.getTokenStore();
        // Include the base URL so the same API key against e.g. staging and live gets separate tokens
        const key = `${TOKEN_SESSION_KEY}:${this.getBaseUrl()}:${this.getApiKey()}`;
        const cached = await store.get(key);

        // Refresh early so a token can't expire partway through a request. A missing or
        // unparseable expiry (NaN) is treated as expired.
        if (cached?.token && cached.expiresAt - TOKEN_REFRESH_MARGIN_MS > Date.now()) {
            return cached.token;
        }

        const { token, expire } = await this.requestAccessToken();
        await store.set(key, { token, expiresAt: new Date(expire).getTime() });

        return token ?? null;
    }

    /**
     * The API only accepts the keys in the URL path, so any error is rethrown with them
     * redacted (and without its `cause` or body), in case either includes them. API errors stay
     * FutureTicketingErrors with their status.
     * @see https://external.futureticketing.ie/v1/#future-ticketing-how-to-access-private-calls-authentication
     */
    async requestAccessToken(): Promise<TokenResponse> {
        const apiKey = this.getApiKey();
        const privateKey = this.getPrivateKey();

        try {
            // The token endpoint isn't versioned: /oauth/token/..., not /v1/oauth/token/...
            return await this.send<TokenResponse>(
                'GET',
                `${this.getBaseUrl()}/oauth/token/${pathSegment(apiKey, 'apiKey')}/${pathSegment(privateKey, 'privateKey')}`,
            );
        } catch (error) {
            let message = error instanceof Error ? error.message : String(error);
            for (const secret of [privateKey, apiKey]) {
                for (const form of new Set([secret, encodeURIComponent(secret)])) {
                    if (!form) continue;
                    message = message.split(form).join('[redacted]');
                }
            }
            throw error instanceof FutureTicketingError
                ? new FutureTicketingError(message, error.status)
                : new Error(message);
        }
    }

    async generateAuthHeaders(): Promise<void> {
        const token = await this.getAccessToken();
        if (!token) {
            throw new Error('No API Access Token');
        }

        this.setHeaders({
            Authorization: `Bearer ${token}`,
        } as HeadersInit);
    }
}
