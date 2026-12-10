import { TOKEN_SESSION_KEY } from '../Constants.js';
import { FutureTicketingRequest } from '../Request/FutureTicketingRequest.js';
import { Client } from './Client.js';
import { AuthInterface } from './Interface/AuthInterface.js';
import { TokenResponse } from '../Response/Types/TokenResponse.js';
import { isPaginatedResponse } from '../Functions.js';
import { MemoryTokenStore, TokenStore } from './TokenStore.js';

/** Shared by every PrivateClient in this process / isolate that has no custom tokenStore */
const defaultTokenStore = new MemoryTokenStore();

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
        method = method.toLowerCase();
        const requestHeaders = this.mergeHeaders(this.getHeaders(), headers ?? {});
        const params: RequestInit = {
            method,
            headers: requestHeaders,
        };

        if (method !== 'get' && req) params.body = JSON.stringify(req);

        const requestPath = path.startsWith('/') ? path.slice(1) : path;
        const request = await fetch(
            `${this.getBaseUrl()}/${this.getVersion()}/${requestPath}`,
            params,
        );
        const response = await this.parseResponse(request);

        if (response?.data && !isPaginatedResponse(response)) {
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
        const key = `${TOKEN_SESSION_KEY}:${this.getApiKey()}`;
        const cached = await store.get(key);

        // A missing or unparseable expiry (NaN) is treated as expired
        if (cached?.token && cached.expiresAt > Date.now()) {
            return cached.token;
        }

        const { token, expire } = await this.requestAccessToken();
        await store.set(key, { token, expiresAt: new Date(expire).getTime() });

        return token ?? null;
    }

    async requestAccessToken(): Promise<TokenResponse> {
        return await this.makeRequest<TokenResponse>(
            'GET',
            `/oauth/token/${this.getApiKey()}/${this.getPrivateKey()}`,
        );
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
