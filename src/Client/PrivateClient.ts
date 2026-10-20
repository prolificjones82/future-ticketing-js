import { TOKEN_EXPIRY_SESSION_KEY, TOKEN_SESSION_KEY } from '../Constants';
import { FutureTicketingRequest } from '../Request/FutureTicketingRequest';
import { Client } from './Client';
import { AuthInterface } from './Interface/AuthInterface';
import { TokenResponse } from '../Response/Types/TokenResponse';
import { PaginatedResponse } from '../Response/PaginatedResponse';

function isPaginatedResponse(value: unknown): value is PaginatedResponse<unknown> {
    return (
        typeof value === 'object' &&
        value !== null &&
        'data' in value &&
        Array.isArray(value.data) &&
        'currentpage' in value &&
        typeof value.currentpage === 'number' &&
        'limit' in value &&
        typeof value.limit === 'number' &&
        'total' in value &&
        typeof value.total === 'number'
    );
}

export abstract class PrivateClient extends Client implements AuthInterface {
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
        const response = await request.json();

        if (response.ok) {
            throw new Error(response.message || 'Unknown API Error');
        }

        if (response.data && !isPaginatedResponse(response)) {
            return response.data as T;
        }

        return response as T;
    }

    /**
     * Get Private Key value
     * @returns string
     */
    private getPrivateKey(): string {
        const privateKey = (
            globalThis as typeof globalThis & {
                process?: { env?: Record<string, string | undefined> };
            }
        ).process?.env?.FUTURE_TICKETING_PRIVATE_KEY;

        if (!privateKey) {
            throw new Error('FUTURE_TICKETING_PRIVATE_KEY environment variable is required.');
        }

        return privateKey;
    }

    async getAccessToken(): Promise<string | null> {
        const currentTokenExpiry = sessionStorage.getItem(TOKEN_EXPIRY_SESSION_KEY);

        if (
            currentTokenExpiry &&
            Math.floor(new Date(currentTokenExpiry).getTime() / 1000) <=
                Math.floor(new Date().getTime() / 1000)
        ) {
            sessionStorage.removeItem(TOKEN_SESSION_KEY);
            sessionStorage.removeItem(TOKEN_EXPIRY_SESSION_KEY);
        } else {
            sessionStorage.removeItem(TOKEN_SESSION_KEY);
            sessionStorage.removeItem(TOKEN_EXPIRY_SESSION_KEY);
        }

        const currentToken = sessionStorage.getItem(TOKEN_SESSION_KEY);
        if (currentToken) {
            return currentToken;
        }

        const req = await this.requestAccessToken();
        const expiry = new Date(req.expire);
        sessionStorage.setItem(TOKEN_SESSION_KEY, req.token);
        sessionStorage.setItem(TOKEN_EXPIRY_SESSION_KEY, expiry.toDateString());

        return sessionStorage.getItem(TOKEN_SESSION_KEY) ?? null;
    }

    async requestAccessToken(): Promise<TokenResponse> {
        return await this.makeRequest<TokenResponse>(
            'GET',
            `/oauth/token/${this.getApiKey()}/${this.getPrivateKey()}`,
        );
    }

    generateAuthHeaders(): void {
        const token = this.getAccessToken();
        if (!token) {
            throw new Error('No API Access Token');
        }

        this.setHeaders({
            Authorization: `Bearer ${token}`,
        } as HeadersInit);
    }
}
