import { Stile } from '../../Types/Stile.js';
import type { Money } from '../../Types/Money.js';

/** Date fields are null when the API sends no usable date (empty or 0000-00-00) */
export type EventBase = {
    id: number;
    internal_id: number | null;
    name: string;
    description: string;
    datetime: Date | null;
    featured: boolean;
    discount: Money;
    open_sales_datetime: Date | null;
    close_sales_datetime: Date | null;
    close_postage_datetime: Date | null;
    eticket_content: string;
    ticket_content: string;
    allow_eticket: number;
    /** Left as the API sends it: documented as a string, sample sends "" */
    show_date: string | number;
    sales_closed_text: string;
    max_ticket: number;
    valid: boolean;
    archived: boolean;
};

export type EventProductBase = {
    event_id: number;
    product_id: number;
    product_name: string;
};

export type EventResponse = EventBase & {
    prebook_start_datetime: Date | null;
    prebook_end_datetime: Date | null;
    prebook_fee: Money;
    prebook_expiry_datetime: Date | null;
    product: EventProduct[];
};

export type EventProduct = EventProductBase & {
    price: Money;
    cost: Money;
    vat: Money;
    discount: Money;
    stock: number;
    available: number;
    used: number;
    valid: boolean;
    mandatory: boolean;
};

export type SingleEventResponse = {
    event: EventBase[];
    event_product: SingleEventProduct[];
    stile: Stile[];
};

export type SingleEventProduct = EventProductBase & {
    scanned: number;
    not_scanned: number;
    total_sold: number;
    event_specific_product: number;
};
