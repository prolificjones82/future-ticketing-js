import { FutureTicketingRequest } from '../../Request/FutureTicketingRequest.js';

export interface ConnectionInterface {
    /**
     * Make an API request
     */
    makeRequest<T>(
        method: string,
        path: string,
        req?: FutureTicketingRequest | null,
        headers?: HeadersInit,
    ): Promise<T>;

    /**
     * Get the configured API Key
     */
    getApiKey(): string;
}
