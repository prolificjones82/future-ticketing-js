import { PaginatedResponse } from './Response/PaginatedResponse.js';
import {
    EventBase,
    EventProduct,
    EventResponse,
    SingleEventProduct,
    SingleEventResponse,
} from './Response/Types/Events.js';
import { Stile } from './Types/Stile.js';
import { ApiEventBase, ApiEventResponse, ApiSingleEventResponse } from './Types/Events.js';
import { Money, MoneyFormat } from './Types/Money.js';
import { EventSearchParams } from './Request/Events.js';
import { FT_DATE_FORMAT, FT_DATETIME_FORMAT } from './Constants.js';

const pad = (value: number): string => String(value).padStart(2, '0');

type WallClock = {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
};

const formatters = new Map<string, Intl.DateTimeFormat>();

const formatterFor = (timeZone: string): Intl.DateTimeFormat => {
    let formatter = formatters.get(timeZone);

    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-GB', {
            timeZone,
            hourCycle: 'h23',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
        formatters.set(timeZone, formatter);
    }

    return formatter;
};

/**
 * Throws a RangeError if `timeZone` isn't a time zone this runtime recognises.
 */
export const assertTimeZone = (timeZone: string): void => {
    try {
        formatterFor(timeZone);
    } catch {
        throw new RangeError(
            `Invalid time zone "${timeZone}". Use an IANA name such as "Europe/Dublin".`,
        );
    }
};

/** The wall-clock date and time of `date` in `timeZone`. */
const wallClockIn = (date: Date, timeZone: string): WallClock => {
    const parts: Record<string, number> = {};

    for (const { type, value } of formatterFor(timeZone).formatToParts(date)) {
        if (type !== 'literal') parts[type] = Number(value);
    }

    return {
        year: parts.year,
        month: parts.month,
        day: parts.day,
        hour: parts.hour,
        minute: parts.minute,
        second: parts.second,
    };
};

const wallClockAsUtc = ({ year, month, day, hour, minute, second }: WallClock): number =>
    Date.UTC(year, month - 1, day, hour, minute, second);

/** The instant at which the clocks in `timeZone` show `wallClock`. */
const zonedWallClockToDate = (wallClock: WallClock, timeZone: string): Date => {
    const guess = wallClockAsUtc(wallClock);
    const offsetAt = (instant: number) =>
        wallClockAsUtc(wallClockIn(new Date(instant), timeZone)) - instant;

    // Correct the guess by the zone's offset; repeat once in case that crosses a DST change
    let instant = guess - offsetAt(guess);
    instant = guess - offsetAt(instant);

    return new Date(instant);
};

const API_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/;
const HAS_OFFSET = /(?:Z|[+-]\d{2}:?\d{2})$/;

/**
 * Parses an API date or date-time string. Values without an offset (e.g. "2026-10-20 19:00:00")
 * are wall-clock times in `timeZone`. Missing, zero ("0000-00-00") or unreadable values give null.
 */
export const parseApiDateTime = (
    value: string | null | undefined,
    timeZone: string,
): Date | null => {
    if (!value || value.startsWith('0000-00-00')) return null;

    if (HAS_OFFSET.test(value)) {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    const match = API_DATE_TIME.exec(value);
    if (!match) return null;

    const [, year, month, day, hour = '0', minute = '0', second = '0'] = match;

    return zonedWallClockToDate(
        {
            year: Number(year),
            month: Number(month),
            day: Number(day),
            hour: Number(hour),
            minute: Number(minute),
            second: Number(second),
        },
        timeZone,
    );
};

/** Formats a Date in `timeZone` using the PHP-style tokens Y, m, d, H and i. */
export const formatDate = (date: Date, format: string, timeZone: string): string => {
    const { year, month, day, hour, minute } = wallClockIn(date, timeZone);
    const tokens: Record<string, string> = {
        Y: String(year),
        m: pad(month),
        d: pad(day),
        H: pad(hour),
        i: pad(minute),
    };

    return format.replace(/[YmdHi]/g, (token) => tokens[token] ?? token);
};

/**
 * Format the search's Date params as the API docs specify: start / end / close sales as
 * date-times, schedule_generate_date and updated_since as dates
 */
export const toEventSearchBody = (params: EventSearchParams, timeZone: string) => {
    const date = (value?: Date) =>
        value ? formatDate(value, FT_DATE_FORMAT, timeZone) : undefined;
    const dateTime = (value?: Date) =>
        value ? formatDate(value, FT_DATETIME_FORMAT, timeZone) : undefined;

    return {
        ...params,
        start_date: dateTime(params.start_date),
        end_date: dateTime(params.end_date),
        close_sales_date: dateTime(params.close_sales_date),
        schedule_generate_date: date(params.schedule_generate_date),
        updated_since: date(params.updated_since),
    };
};

/** A numeric string becomes a number; anything else is left as it is */
const toApiNumber = (value: unknown): unknown =>
    typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))
        ? Number(value)
        : value;

/** `true`, `1` and `"1"` are true and anything else is false; a missing value is left missing */
const toApiFlag = (value: unknown): unknown =>
    value === undefined || value === null ? value : value === true || value === 1 || value === '1';

/**
 * Convert the listed fields of an API object, which may arrive as strings (e.g. `"1"`, `"0"`),
 * to numbers and booleans. Other fields are copied unchanged.
 */
const withApiTypes = (
    value: object,
    numbers: readonly string[],
    flags: readonly string[] = [],
): Record<string, unknown> => {
    const result: Record<string, unknown> = { ...value };

    for (const key of numbers) {
        if (key in result) result[key] = toApiNumber(result[key]);
    }
    for (const key of flags) {
        if (key in result) result[key] = toApiFlag(result[key]);
    }

    return result;
};

const EVENT_NUMBERS = ['id', 'internal_id', 'allow_eticket', 'max_ticket'] as const;
const EVENT_FLAGS = ['featured', 'valid', 'archived'] as const;
const PRODUCT_NUMBERS = ['event_id', 'product_id', 'stock', 'available', 'used'] as const;
const PRODUCT_FLAGS = ['valid', 'mandatory'] as const;
const ENTRY_PRODUCT_NUMBERS = [
    'event_id',
    'product_id',
    'scanned',
    'not_scanned',
    'total_sold',
    'event_specific_product',
] as const;
const STILE_NUMBERS = ['scanned', 'child'] as const;
const PAGING_NUMBERS = ['currentpage', 'limit', 'total'] as const;

export const toEventBase = (
    event: ApiEventBase,
    timeZone: string,
    money: MoneyFormat,
): EventBase => ({
    ...(withApiTypes(event, EVENT_NUMBERS, EVENT_FLAGS) as Omit<
        EventBase,
        'datetime' | 'open_sales_datetime' | 'close_sales_datetime' | 'close_postage_datetime'
    >),
    datetime: parseApiDateTime(event.datetime, timeZone),
    open_sales_datetime: parseApiDateTime(event.open_sales_datetime, timeZone),
    close_sales_datetime: parseApiDateTime(event.close_sales_datetime, timeZone),
    close_postage_datetime: parseApiDateTime(event.close_postage_datetime, timeZone),
    discount: new Money(event.discount, money),
});

export const toEventResponse = (
    event: ApiEventResponse,
    timeZone: string,
    money: MoneyFormat,
): EventResponse => {
    return {
        ...event,
        ...toEventBase(event, timeZone, money),
        prebook_start_datetime: parseApiDateTime(event.prebook_start_datetime, timeZone),
        prebook_end_datetime: parseApiDateTime(event.prebook_end_datetime, timeZone),
        prebook_expiry_datetime: parseApiDateTime(event.prebook_expiry_datetime, timeZone),
        prebook_fee: new Money(event.prebook_fee, money),
        product: event.product.map((product) => ({
            ...(withApiTypes(product, PRODUCT_NUMBERS, PRODUCT_FLAGS) as Omit<
                EventProduct,
                'price' | 'cost' | 'vat' | 'discount'
            >),
            price: new Money(product.price, money),
            cost: new Money(product.cost, money),
            vat: new Money(product.vat, money),
            discount: new Money(product.discount, money),
        })),
    };
};

export const toSingleEventResponse = (
    response: ApiSingleEventResponse,
    timeZone: string,
    money: MoneyFormat,
): SingleEventResponse => ({
    ...response,
    event: response.event.map((event) => toEventBase(event, timeZone, money)),
    event_product: response.event_product.map(
        (product) => withApiTypes(product, ENTRY_PRODUCT_NUMBERS) as SingleEventProduct,
    ),
    stile: response.stile.map((stile) => ({
        ...(withApiTypes(stile, STILE_NUMBERS) as Omit<Stile, 'group_date'>),
        group_date: parseApiDateTime(stile.group_date, timeZone),
    })),
});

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

/**
 * Validate a numeric URL path value (Future Ticketing IDs, page numbers and limits), so caller
 * input can't change which endpoint is called
 *
 * @throws Error when `value` isn't a non-negative integer
 */
export const numericPathSegment = (value: string | number, name: string): string => {
    const segment = String(value);

    if (!/^\d+$/.test(segment)) {
        throw new Error(`Invalid ${name}: expected a non-negative integer`);
    }

    return segment;
};

/**
 * Encode a free-text URL path value. `encodeURIComponent` leaves `.` alone, and URL parsing
 * treats `.` and `..` as directory steps, so those are rejected along with empty values.
 *
 * @throws Error when `value` is empty, `.` or `..`
 */
export const pathSegment = (value: string, name: string): string => {
    const segment = String(value);

    if (segment === '' || segment === '.' || segment === '..') {
        throw new Error(`Invalid ${name}: must not be empty, "." or ".."`);
    }

    return encodeURIComponent(segment);
};

/**
 * The API wraps most single results in an array (e.g. `[{ updated, id }]`). Return the first
 * element, or the value itself if it isn't an array.
 *
 * @throws Error when the array is empty
 */
export const firstResult = <T>(value: T | T[]): T => {
    if (!Array.isArray(value)) return value;

    if (value.length === 0) {
        throw new Error('Future Ticketing API returned no result');
    }

    return value[0];
};

/** Convert `id` to a number; the API sends some IDs as strings (e.g. `"555"`) */
export const withNumericId = <T extends { id: number | string }>(value: T): T & { id: number } => ({
    ...value,
    id: Number(value.id),
});

/**
 * Give every paginated response the same shape: some list endpoints (e.g. customer addresses)
 * send `current_page` instead of `currentpage`, and some send `limit` / `total` as strings.
 */
export const normalisePagination = (value: unknown): unknown => {
    if (
        typeof value !== 'object' ||
        value === null ||
        !('data' in value) ||
        !Array.isArray(value.data)
    ) {
        return value;
    }

    let result = value as Record<string, unknown>;

    if ('current_page' in result && !('currentpage' in result)) {
        const { current_page, ...rest } = result;
        result = { currentpage: current_page, ...rest };
    }

    return 'currentpage' in result ? withApiTypes(result, PAGING_NUMBERS) : result;
};
