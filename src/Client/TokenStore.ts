export type CachedToken = {
    token: string;
    /** Expiry as a Unix timestamp in milliseconds */
    expiresAt: number;
};

/**
 * Where API access tokens are cached between requests.
 *
 * Values are plain data so they can be shared safely across requests, including on
 * Cloudflare Workers (e.g. backed by Workers KV).
 */
export interface TokenStore {
    get(key: string): Promise<CachedToken | null> | CachedToken | null;
    set(key: string, token: CachedToken): Promise<void> | void;
}

/**
 * Default token store: a Map shared by every client in the current process / isolate.
 */
export class MemoryTokenStore implements TokenStore {
    private items = new Map<string, CachedToken>();

    get(key: string): CachedToken | null {
        return this.items.get(key) ?? null;
    }

    set(key: string, token: CachedToken): void {
        this.items.set(key, token);
    }

    clear(): void {
        this.items.clear();
    }
}
