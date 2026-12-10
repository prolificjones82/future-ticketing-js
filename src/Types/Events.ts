import { FutureTicketingRequest } from '../Request/FutureTicketingRequest.js';
import {
    EventBase,
    EventProduct,
    EventResponse,
    SingleEventResponse,
} from '../Response/Types/Events.js';
import { MoneyAmount } from './Money.js';

export type EventExpandType =
    'organiser' | 'artist' | 'sponsor' | 'voucher' | 'product_quantity_discount';

export type ApiEventProduct = Omit<EventProduct, 'price' | 'cost' | 'vat' | 'discount'> & {
    price: MoneyAmount;
    cost: MoneyAmount;
    vat: MoneyAmount;
    discount: MoneyAmount;
};

export type ApiEventResponse = Omit<EventResponse, 'discount' | 'prebook_fee' | 'product'> & {
    discount: MoneyAmount;
    prebook_fee: MoneyAmount;
    product: ApiEventProduct[];
};

export type ApiSingleEventResponse = Omit<SingleEventResponse, 'event'> & {
    event: Array<Omit<EventBase, 'discount'> & { discount: MoneyAmount }>;
};
