import { PaginatedResponse } from './Response/PaginatedResponse.js';
import {
    EventBase,
    EventCategory,
    EventCategoryType,
    EventGroup,
    EventProduct,
    EventResponse,
    EventTicketEntryResponse,
    EventTransferSummary,
    SingleEventProduct,
    SingleEventResponse,
} from './Response/Types/Events.js';
import { Stile } from './Types/Stile.js';
import {
    ApiEventBase,
    ApiEventCategory,
    ApiEventCategoryType,
    ApiEventGroup,
    ApiEventResponse,
    ApiEventTicketEntryResponse,
    ApiEventTransferSummary,
    ApiSingleEventProduct,
    ApiSingleEventResponse,
} from './Types/Events.js';
import { currencyFromApi, Money, MoneyFormat } from './Types/Money.js';
import {
    AddOrderResponse,
    HandlingFeeResponse,
    OrderResponse,
    OrderSummary,
    PaymentStatusResponse,
    PreviousOrder,
} from './Response/Types/Orders.js';
import {
    ApiAddOrderResponse,
    ApiHandlingFeeResponse,
    ApiOrderResponse,
    ApiOrderSummary,
    ApiPaymentStatusResponse,
    ApiPreviousOrder,
} from './Types/Orders.js';
import { AddOrderRequest, OrderSearchParams, UpdateOrderRequest } from './Request/Orders.js';
import { AccountSearchParams, AddAccountRequest, RewardsParams } from './Request/Account.js';
import {
    ActiveTicketsResponse,
    AddAccountResponse,
    CustomerAccount,
    RewardsResponse,
    TicketTransferResponse,
} from './Response/Types/Account.js';
import {
    ApiActiveTicketsResponse,
    ApiAddAccountResponse,
    ApiCustomerAccount,
    ApiRewardsResponse,
    ApiTicketTransferResponse,
} from './Types/Account.js';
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

const toEntryProduct = (product: ApiSingleEventProduct): SingleEventProduct =>
    withApiTypes(product, ENTRY_PRODUCT_NUMBERS) as SingleEventProduct;

export const toSingleEventResponse = (
    response: ApiSingleEventResponse,
    timeZone: string,
    money: MoneyFormat,
): SingleEventResponse => ({
    ...response,
    event: response.event.map((event) => toEventBase(event, timeZone, money)),
    event_product: response.event_product.map(toEntryProduct),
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

// --- Orders -----------------------------------------------------------------------------------

const ORDER_NUMBERS = ['id'] as const;
const ORDER_FLAGS = ['terms_accepted', 'more_info', 'more_info2'] as const;
const ORDER_DETAIL_NUMBERS = [
    'id',
    'parent_id',
    'product_type',
    'event_id',
    'product_id',
    'quantity',
    'redeemed',
    'suggested',
] as const;
const ORDER_DETAIL_FLAGS = ['send_eticket'] as const;
const ORDER_BARCODE_NUMBERS = ['id', 'scans_available'] as const;
const ORDER_BARCODE_FLAGS = ['allow_entry', 'ticket_valid', 'ticket_cancelled'] as const;
const ORDER_EXTRA_FIELD_NUMBERS = ['order_detail_id', 'extra_field_id'] as const;
const PREVIOUS_ORDER_NUMBERS = [
    'id',
    'previous_id',
    'user_id',
    'status_id',
    'country_id',
    'payment_method_id',
    'delivery_id',
    'site_id',
] as const;
const PREVIOUS_ORDER_FLAGS = [
    'accept_terms',
    'accept_moreinfo',
    'accept_moreinfo2',
    'show_price',
] as const;
const ADDED_DETAIL_NUMBERS = [
    'order_detail_id',
    'event_id',
    'product_id',
    'ticket_quantity',
    'ticket_type',
    'scan_amount',
] as const;
const ADDED_DETAIL_FLAGS = ['bundle'] as const;
const ORDER_TICKET_NUMBERS = ['ticket_id', 'scans_available', 'event_id', 'product_id'] as const;
const ORDER_TICKET_FLAGS = ['send_eticket'] as const;
const ORDER_SUMMARY_NUMBERS = ['id', 'ticket_count'] as const;
const ORDER_SUMMARY_DETAIL_NUMBERS = ['id', 'quantity'] as const;

/** Convert a raw order ticket; `product_price` (only sent by some endpoints) becomes Money */
const toOrderTicket = (ticket: object, money: MoneyFormat) => {
    const result = withApiTypes(ticket, ORDER_TICKET_NUMBERS, ORDER_TICKET_FLAGS);
    if (result.product_price !== undefined) {
        result.product_price = new Money(result.product_price as string | number, money);
    }
    return result;
};

/** An order from the search endpoints */
export const toOrderResponse = (
    order: ApiOrderResponse,
    timeZone: string,
    money: MoneyFormat,
): OrderResponse =>
    ({
        ...withApiTypes(order, ORDER_NUMBERS, ORDER_FLAGS),
        order_date: parseApiDateTime(order.order_date, timeZone),
        order_amount: new Money(order.order_amount, money),
        detail: (order.detail ?? []).map((detail) => ({
            ...withApiTypes(detail, ORDER_DETAIL_NUMBERS, ORDER_DETAIL_FLAGS),
            event_date: parseApiDateTime(detail.event_date, timeZone),
            product_price: new Money(detail.product_price, money),
            product_vat: new Money(detail.product_vat, money),
            barcode: detail.barcode?.map((barcode) => ({
                ...withApiTypes(barcode, ORDER_BARCODE_NUMBERS, ORDER_BARCODE_FLAGS),
                scan_datetime: parseApiDateTime(barcode.scan_datetime, timeZone),
            })),
        })),
        extra_field: order.extra_field?.map((field) =>
            withApiTypes(field, ORDER_EXTRA_FIELD_NUMBERS),
        ),
    }) as unknown as OrderResponse;

/** A previous order (renewals). Its money uses the order's own currency when it has one. */
export const toPreviousOrder = (
    order: ApiPreviousOrder,
    timeZone: string,
    money: MoneyFormat,
): PreviousOrder =>
    ({
        ...withApiTypes(order, PREVIOUS_ORDER_NUMBERS, PREVIOUS_ORDER_FLAGS),
        order_date_time: parseApiDateTime(order.order_date_time, timeZone),
        order_amount: new Money(order.order_amount, {
            ...money,
            currency: currencyFromApi(order.currency, money.currency ?? 'GBP'),
        }),
    }) as unknown as PreviousOrder;

/** The result of adding an order; `money` should use the currency the order was added with */
export const toAddOrderResponse = (
    response: ApiAddOrderResponse,
    timeZone: string,
    money: MoneyFormat,
): AddOrderResponse =>
    ({
        ...withApiTypes(response, ['id']),
        order_detail: (response.order_detail ?? []).map((detail) => ({
            ...withApiTypes(detail, ADDED_DETAIL_NUMBERS, ADDED_DETAIL_FLAGS),
            event_date: parseApiDateTime(detail.event_date, timeZone),
            ticket_price: new Money(detail.ticket_price, money),
            ticket_vat: new Money(detail.ticket_vat, money),
        })),
        ticket: (response.ticket ?? []).map((ticket) => toOrderTicket(ticket, money)),
    }) as unknown as AddOrderResponse;

export const toPaymentStatusResponse = (
    response: ApiPaymentStatusResponse,
    money: MoneyFormat,
): PaymentStatusResponse =>
    ({
        ...withApiTypes(response, ['id']),
        ticket: (response.ticket ?? []).map((ticket) => toOrderTicket(ticket, money)),
    }) as unknown as PaymentStatusResponse;

export const toHandlingFeeResponse = (
    response: ApiHandlingFeeResponse,
    money: MoneyFormat,
): HandlingFeeResponse =>
    ({
        ...response,
        data: withApiTypes(response.data ?? {}, ['delivery_id', 'quantity']),
        delivery: {
            ...withApiTypes(response.delivery ?? {}, ['id', 'qty'], ['eticket_send']),
            amount: new Money(response.delivery?.amount, money),
            vat: new Money(response.delivery?.vat, money),
            full_amount: new Money(response.delivery?.full_amount, money),
        },
    }) as unknown as HandlingFeeResponse;

export const toOrderSummary = (
    summary: ApiOrderSummary,
    timeZone: string,
    money: MoneyFormat,
): OrderSummary =>
    ({
        ...withApiTypes(summary, ORDER_SUMMARY_NUMBERS),
        order_date: parseApiDateTime(summary.order_date, timeZone),
        order_amount: new Money(summary.order_amount, money),
        detail: (summary.detail ?? []).map((detail) => ({
            ...withApiTypes(detail, ORDER_SUMMARY_DETAIL_NUMBERS),
            event_date: parseApiDateTime(detail.event_date, timeZone),
            event_date_live: parseApiDateTime(detail.event_date_live, timeZone),
        })),
    }) as unknown as OrderSummary;

/** Format the search's Date params as `Y-m-d`, as the API docs specify */
export const toOrderSearchBody = (params: OrderSearchParams, timeZone: string) => {
    const body: Record<string, unknown> = { ...params };

    for (const key of ['start_date', 'end_date', 'updated_since'] as const) {
        const value = params[key];
        if (value) body[key] = formatDate(value, FT_DATE_FORMAT, timeZone);
    }

    return body;
};

/** Format `order_date_time` as `Y-m-d H:i` in the time zone, when one is given */
export const toAddOrderBody = (
    order: AddOrderRequest | UpdateOrderRequest,
    timeZone: string,
): Record<string, unknown> => {
    const { order_date_time, ...rest } = order;

    return order_date_time
        ? { ...rest, order_date_time: formatDate(order_date_time, FT_DATETIME_FORMAT, timeZone) }
        : rest;
};

// --- Accounts ---------------------------------------------------------------------------------

/** Parse the listed date fields that are present; other fields are copied unchanged */
const withApiDates = (
    value: Record<string, unknown>,
    keys: readonly string[],
    timeZone: string,
): Record<string, unknown> => {
    const result = { ...value };

    for (const key of keys) {
        if (key in result) {
            result[key] = parseApiDateTime(result[key] as string | null | undefined, timeZone);
        }
    }

    return result;
};

/** Format the listed Date fields that are set; other fields are copied unchanged */
const withFormattedDates = (
    value: object,
    keys: readonly string[],
    format: string,
    timeZone: string,
): Record<string, unknown> => {
    const result: Record<string, unknown> = { ...value };

    for (const key of keys) {
        if (result[key] instanceof Date) {
            result[key] = formatDate(result[key] as Date, format, timeZone);
        }
    }

    return result;
};

const ACCOUNT_NUMBERS = ['id', 'company_id', 'last_order_id', 'parent_account'] as const;
const ACCOUNT_FLAGS = [
    'more_info',
    'more_info2',
    'more_info3',
    'more_info4',
    'archived',
    'order_block',
    'gdpr_anonymised',
] as const;
const ACCOUNT_DATES = ['dob', 'added', 'last_order_date', 'edited'] as const;
const ACTIVE_TICKET_NUMBERS = [
    'order_id',
    'order_status_id',
    'ticket_id',
    'product_id',
    'account_id',
    'account_id_set',
    'product_category_id',
    'product_type_id',
] as const;
const ACTIVE_TICKET_FLAGS = ['allow_wallet', 'allow_android', 'allow_ios'] as const;
const REWARD_NUMBERS = ['id', 'account_id', 'category_id', 'order_id', 'status', 'points'] as const;

/** A customer account, without the password hash the API sends */
export const toCustomerAccount = (
    account: ApiCustomerAccount,
    timeZone: string,
): CustomerAccount => {
    const { password: _password, ...rest } = account;

    return withApiDates(
        withApiTypes(rest, ACCOUNT_NUMBERS, ACCOUNT_FLAGS),
        ACCOUNT_DATES,
        timeZone,
    ) as unknown as CustomerAccount;
};

/** Format the search's Date params as `Y-m-d`, as the API docs specify */
export const toAccountSearchBody = (
    params: AccountSearchParams | RewardsParams,
    timeZone: string,
): Record<string, unknown> =>
    withFormattedDates(
        params,
        ['start_date', 'end_date', 'updated_since'],
        FT_DATE_FORMAT,
        timeZone,
    );

/** Format `dob` as `Y-m-d`, and the company and category `added` dates as `Y-m-d H:i` */
export const toAddAccountBody = (
    account: AddAccountRequest,
    timeZone: string,
): Record<string, unknown> => {
    const body = withFormattedDates(account, ['dob'], FT_DATE_FORMAT, timeZone);

    if (account.company) {
        body.company = withFormattedDates(account.company, ['added'], FT_DATETIME_FORMAT, timeZone);
    }
    if (account.category) {
        body.category = account.category.map((category) =>
            withFormattedDates(category, ['added'], FT_DATETIME_FORMAT, timeZone),
        );
    }

    return body;
};

export const toAddAccountResponse = (
    response: ApiAddAccountResponse,
    timeZone: string,
): AddAccountResponse =>
    ({
        ...withApiTypes(response, ['id']),
        data: response.data && {
            ...withApiDates(withApiTypes(response.data, ['id']), ['added'], timeZone),
            address: (response.data.address ?? []).map((address) =>
                withApiTypes(address, ['added']),
            ),
            category: (response.data.category ?? []).map((category) =>
                withApiTypes(category, ['category', 'added']),
            ),
        },
    }) as unknown as AddAccountResponse;

export const toActiveTicketsResponse = (
    response: ApiActiveTicketsResponse,
    timeZone: string,
): ActiveTicketsResponse => {
    const data: Record<string, unknown> = {};

    for (const [list, tickets] of Object.entries(response.data ?? {})) {
        data[list] = Array.isArray(tickets)
            ? tickets.map((ticket) =>
                  withApiDates(
                      withApiTypes(ticket, ACTIVE_TICKET_NUMBERS, ACTIVE_TICKET_FLAGS),
                      ['transfer_started'],
                      timeZone,
                  ),
              )
            : tickets;
    }

    return {
        ...withApiTypes(response, [], ['transfer']),
        data,
    } as unknown as ActiveTicketsResponse;
};

export const toTicketTransferResponse = (
    response: ApiTicketTransferResponse,
    timeZone: string,
): TicketTransferResponse => {
    const result = withApiTypes(response, [], ['transfer']);

    if (response.data) {
        result.data = withApiDates(
            withApiTypes(response.data, ['scans_available']),
            ['transfer_started'],
            timeZone,
        );
    }

    return result as unknown as TicketTransferResponse;
};

/** FT Rewards transactions, without the echo of the request the API sends */
export const toRewardsResponse = (
    response: ApiRewardsResponse,
    timeZone: string,
    money: MoneyFormat,
): RewardsResponse => {
    const { query: _query, ...rest } = response;

    return {
        ...withApiTypes(rest, ['page_count', 'balance']),
        data: (response.data ?? []).map((transaction) => ({
            ...withApiDates(
                withApiTypes(transaction, REWARD_NUMBERS),
                ['added_datetime', 'expiry_date'],
                timeZone,
            ),
            value: new Money(transaction.value, money),
        })),
    } as unknown as RewardsResponse;
};

// --- Event entry and lookups ------------------------------------------------------------------

export const toEventTicketEntryResponse = (
    response: ApiEventTicketEntryResponse,
    timeZone: string,
    money: MoneyFormat,
): EventTicketEntryResponse => ({
    event: (response.event ?? []).map((event) => toEventBase(event, timeZone, money)),
    event_product: (response.event_product ?? []).map(toEntryProduct),
    scanned: (response.scanned ?? []).map(
        (scan) =>
            withApiDates(
                withApiTypes(scan, ['order_id', 'order_detail_id']),
                ['scandatetime'],
                timeZone,
            ) as unknown as EventTicketEntryResponse['scanned'][number],
    ),
});

/** An event group, category type or category, with its ids and flags converted */
export const toEventLookup = <T extends EventGroup | EventCategoryType | EventCategory>(
    item: ApiEventGroup | ApiEventCategoryType | ApiEventCategory,
): T => withApiTypes(item, ['id', 'type_id', 'ordering'], ['valid']) as unknown as T;

export const toEventTransferSummary = (summary: ApiEventTransferSummary): EventTransferSummary =>
    ({
        ...withApiTypes(summary, ['id']),
        transfer_summary: withApiTypes(summary.transfer_summary ?? {}, [
            'assigned',
            'not_assigned_b2b',
            'not_assigned_b2c',
            'transferring',
        ]),
    }) as unknown as EventTransferSummary;
