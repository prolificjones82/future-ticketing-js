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

/** A ticket scan, from an event's ticket entry */
export type ScannedTicket = {
    order_id: number;
    order_detail_id: number;
    barcode: string;
    /** The stile (scanner) it was scanned at */
    stile: string;
    scandatetime: Date | null;
};

export type EventTicketEntryResponse = {
    event: EventBase[];
    event_product: SingleEventProduct[];
    scanned: ScannedTicket[];
};

export type EventGroup = {
    id: number;
    name: string;
    ordering: number;
    valid: boolean;
};

export type EventCategoryType = {
    id: number;
    name: string;
    valid: boolean;
};

export type EventCategory = {
    id: number;
    /** The event category type's ID */
    type_id: number;
    name: string;
    description: string;
    ordering: number;
    valid: boolean;
};

/**
 * Ticket transfer counts for an event, for tickets on paid, non-cancelled orders. The counts
 * overlap (`transferring` overlaps the others), so don't add them together.
 */
export type EventTransferSummary = {
    id: number;
    name: string;
    transfer_summary: {
        assigned: number;
        not_assigned_b2b: number;
        not_assigned_b2c: number;
        transferring: number;
    };
};
