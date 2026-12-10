import {
    EventBase,
    EventProduct,
    EventResponse,
    SingleEventResponse,
} from '../Response/Types/Events.js';
import { MoneyAmount } from './Money.js';
import { Stile } from './Stile.js';

export type EventExpandType =
    'organiser' | 'artist' | 'sponsor' | 'voucher' | 'product_quantity_discount';

export type ApiEventProduct = Omit<EventProduct, 'price' | 'cost' | 'vat' | 'discount'> & {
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

export type ApiEventBase = Omit<EventBase, 'discount' | EventBaseDateField> &
    Record<EventBaseDateField, ApiDateTime> & {
        discount: MoneyAmount;
    };

export type ApiEventResponse = Omit<
    EventResponse,
    'discount' | 'prebook_fee' | 'product' | EventDateField
> &
    Record<EventDateField, ApiDateTime> & {
        discount: MoneyAmount;
        prebook_fee: MoneyAmount;
        product: ApiEventProduct[];
    };

export type ApiStile = Omit<Stile, 'group_date'> & {
    group_date: ApiDateTime;
};

export type ApiSingleEventResponse = Omit<SingleEventResponse, 'event' | 'stile'> & {
    event: ApiEventBase[];
    stile: ApiStile[];
};
