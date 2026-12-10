/**
 * Thrown when the Future Ticketing API returns an error: a non-2xx status, a body that isn't
 * JSON, or a body with `ok: false`
 */
export class FutureTicketingError extends Error {
    /** HTTP status of the response, e.g. 401, 404 or 429 */
    readonly status: number;
    /** The parsed JSON body, or the raw text when it isn't JSON */
    readonly body: unknown;

    constructor(message: string, status: number, body?: unknown) {
        super(message);
        this.name = 'FutureTicketingError';
        this.status = status;
        this.body = body;
    }
}
