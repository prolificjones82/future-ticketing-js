import {
    EventBase,
    EventCategory,
    EventCategoryType,
    EventGroup,
    EventProduct,
    EventResponse,
    EventTransferSummary,
    ScannedTicket,
    SingleEventProduct,
    SingleEventResponse,
} from '../Response/Types/Events.js';
import { ApiShape } from './Api.js';
import { MoneyAmount } from './Money.js';
import { Stile } from './Stile.js';

export type EventExpandType =
    'organiser' | 'artist' | 'sponsor' | 'voucher' | 'product_quantity_discount';

/** The API sometimes sends numbers and flags as strings, e.g. `"1"` or `"0"` */
type ApiValue<V> = V extends boolean
    ? boolean | number | string
    : V extends number
      ? number | string
      : V;

type ApiFields<T> = { [K in keyof T]: ApiValue<T[K]> };

export type ApiEventProduct = ApiFields<
    Omit<EventProduct, 'price' | 'cost' | 'vat' | 'discount'>
> & {
    price: MoneyAmount;
    cost: MoneyAmount;
    vat: MoneyAmount;
    discount: MoneyAmount;
};

/** A date or date-time string as sent by the API, e.g. "2026-10-20 19:00:00" */
export type ApiDateTime = string | null;

type EventBaseDateField =
    'datetime' | 'open_sales_datetime' | 'close_sales_datetime' | 'close_postage_datetime';

type EventDateField =
    | EventBaseDateField
    | 'prebook_start_datetime'
    | 'prebook_end_datetime'
    | 'prebook_expiry_datetime';

export type ApiEventBase = ApiFields<Omit<EventBase, 'discount' | EventBaseDateField>> &
    Record<EventBaseDateField, ApiDateTime> & {
        discount: MoneyAmount;
    };

export type ApiEventResponse = ApiFields<
    Omit<EventResponse, 'discount' | 'prebook_fee' | 'product' | EventDateField>
> &
    Record<EventDateField, ApiDateTime> & {
        discount: MoneyAmount;
        prebook_fee: MoneyAmount;
        product: ApiEventProduct[];
    };

export type ApiStile = ApiFields<Omit<Stile, 'group_date'>> & {
    group_date: ApiDateTime;
};

export type ApiSingleEventProduct = ApiFields<SingleEventProduct>;

export type ApiSingleEventResponse = Omit<
    SingleEventResponse,
    'event' | 'event_product' | 'stile'
> & {
    event: ApiEventBase[];
    event_product: ApiSingleEventProduct[];
    stile: ApiStile[];
};

export type ApiEventTicketEntryResponse = {
    event: ApiEventBase[];
    event_product: ApiSingleEventProduct[];
    scanned: ApiShape<ScannedTicket>[];
};

export type ApiEventGroup = ApiShape<EventGroup>;
export type ApiEventCategoryType = ApiShape<EventCategoryType>;
export type ApiEventCategory = ApiShape<EventCategory>;
export type ApiEventTransferSummary = ApiShape<EventTransferSummary>;
