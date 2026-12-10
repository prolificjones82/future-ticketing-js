import { PaginatedResponse } from './Response/PaginatedResponse.js';
import { EventResponse } from './Response/Types/Events.js';
import { ApiEventResponse } from './Types/Events.js';
import { Money } from './Types/Money.js';
import { EventSearchParams } from './Request/Events.js';
import { FT_DATE_FORMAT, FT_DATETIME_FORMAT } from './Constants.js';

const pad = (value: number): string => String(value).padStart(2, '0');

/** Formats a Date using the PHP-style tokens Y, m, d, H and i. */
export const formatDate = (date: Date, format: string): string => {
    const tokens: Record<string, string> = {
        Y: String(date.getFullYear()),
        m: pad(date.getMonth() + 1),
        d: pad(date.getDate()),
        H: pad(date.getHours()),
        i: pad(date.getMinutes()),
    };

    return format.replace(/[YmdHi]/g, (token) => tokens[token] ?? token);
};

export const toEventSearchBody = (params: EventSearchParams) => {
    const date = (value?: Date) => (value ? formatDate(value, FT_DATE_FORMAT) : undefined);
    const dateTime = (value?: Date) => (value ? formatDate(value, FT_DATETIME_FORMAT) : undefined);

    return {
        ...params,
        start_date: date(params.start_date),
        end_date: date(params.end_date),
        close_sales_date: date(params.close_sales_date),
        schedule_generate_date: date(params.schedule_generate_date),
        updated_since: dateTime(params.updated_since),
    };
};

export const toEventResponse = (event: ApiEventResponse): EventResponse => {
    return {
        ...event,
        discount: new Money(event.discount),
        prebook_fee: new Money(event.prebook_fee),
        product: event.product.map((product) => ({
            ...product,
            price: new Money(product.price),
            cost: new Money(product.cost),
            vat: new Money(product.vat),
            discount: new Money(product.discount),
        })),
    };
};

export const isPaginatedResponse = (value: unknown): value is PaginatedResponse<unknown> => {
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
};
