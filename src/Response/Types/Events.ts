import { Stile } from '../../Types/Stile.js';
import type { Money } from '../../Types/Money.js';

export type EventBase = {
    id: number;
    internal_id: number | null;
    name: string;
    description: string;
    datetime: Date;
    featured: boolean;
    discount: Money;
    open_sales_datetime: Date;
    close_sales_datetime: Date;
    close_postage_datetime: Date;
    eticket_content: string;
    ticket_content: string;
    allow_eticket: number;
    show_date: number;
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
    prebook_start_datetime: Date;
    prebook_end_datetime: Date;
    prebook_fee: Money;
    prebook_expiry_datetime: Date;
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
