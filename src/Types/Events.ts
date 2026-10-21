import { FutureTicketingRequest } from '../Request/FutureTicketingRequest';
import {
    EventBase,
    EventProduct,
    EventResponse,
    SingleEventResponse,
} from '../Response/Types/Events';
import { MoneyAmount } from './Money';

export interface EventSearchParams extends FutureTicketingRequest {
    start_date?: Date;
    end_date?: Date;
    close_sales_date?: Date;
    venue_uuid?: string;
    force_venue?: number;
    active?: number;
    expand_schedule?: boolean;
    schedule_generate_date?: Date;
    check_capacity?: number;
    event_id?: number;
    updated_since?: Date;
    product_category_id?: number[];
    product_area_id?: number[];
    check_venue?: number;
    check_charges?: number;
    check_seating?: number;
    check_event_child?: number;
    check_event_parent?: number;
    check_linked_product?: number;
    check_product_category?: number;
    check_product_type?: number;
    check_account_discounts?: number;
    event_list?: number[];
    event_uuid?: string;
    seo_url?: string;
    group_id?: number;
    name?: string;
    name_search?: string;
    event_category?: number | number[];
    organiser?: number | number[];
    artist?: number | number[];
    venue?: number | number[];
    venue_force?: number;
    featured?: number;
    active_product?: number;
    check_registration_date?: number;
    account_category?: number[];
    filter_product_type?: number[];
    limit_product_area_id?: number[];
    schedule_event_id?: number;
    seat_reservation_token?: string;
    voucher_code?: string;
    expand?: EventExpandType[];
}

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
