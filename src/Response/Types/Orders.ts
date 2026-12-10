import type { Money } from '../../Types/Money.js';

/** A ticket (barcode) on an order detail line */
export type OrderBarcode = {
    id: number;
    uuid: string | null;
    barcode_ean13: string;
    barcode_external: string | null;
    scan_datetime: Date | null;
    scan_detail: string | null;
    scanner_no: string | null;
    allow_entry: boolean;
    ticket_valid: boolean;
    scans_available: number;
    ticket_cancelled: boolean;
    account_transferred: string | null;
    seat: string | null;
};

export type OrderDetail = {
    id: number;
    parent_id: number | null;
    product_type: number;
    event_id: number;
    event: string;
    event_date: Date | null;
    product_id: number;
    product: string;
    quantity: number;
    product_price: Money;
    product_vat: Money;
    redeemed: number;
    suggested: number;
    send_eticket: boolean;
    /** Not sent for lines without tickets */
    barcode?: OrderBarcode[];
};

export type OrderExtraField = {
    order_detail_id: number;
    barcode: string;
    barcode_external: string;
    extra_field_id: number;
    extra_field_name: string;
    value: string;
};

/** An order from the search endpoints. Money uses the configured currency. */
export type OrderResponse = {
    id: number;
    account_uuid: string | null;
    status: string;
    order_date: Date | null;
    email: string;
    order_amount: Money;
    title: string | null;
    first_name: string;
    second_name: string;
    address1: string;
    address2: string;
    address3: string;
    address4: string;
    address5: string;
    address6: string;
    county: string;
    postcode: string;
    country: string;
    phone: string;
    payment_type: string;
    terms_accepted: boolean;
    more_info: boolean;
    more_info2: boolean;
    comment: string;
    detail: OrderDetail[];
    extra_field?: OrderExtraField[];
};

/** A previous order for an email address (renewals). Money uses the order's own currency. */
export type PreviousOrder = {
    id: number;
    account_uuid?: string | null;
    previous_id: number | null;
    user_order_uuid: string | null;
    user_id: number;
    payment_id: string;
    status_id: number;
    order_amount: Money;
    order_date_time: Date | null;
    order_email: string;
    order_company: string | null;
    order_title: string | null;
    first_name: string;
    second_name: string;
    address1: string | null;
    address2: string | null;
    address3: string | null;
    address4: string | null;
    address5: string | null;
    address6: string | null;
    county: string | null;
    postcode: string | null;
    country_id: number;
    phone: string | null;
    payment_method_id: number;
    payment_provider: string;
    payment_result: string | null;
    accept_terms: boolean;
    accept_moreinfo: boolean;
    accept_moreinfo2: boolean;
    show_price: boolean;
    currency: string;
    delivery_id: number;
    site_id: number | null;
};

/** A ticket created or updated by adding an order or updating its payment status */
export type OrderTicket = {
    barcode_ean13: string;
    ticket_id?: number;
    scans_available?: number;
    event_id: number;
    event_name: string;
    product_id: number;
    product_name: string;
    product_price?: Money;
    seat?: string | null;
    send_eticket?: boolean;
};

export type AddedOrderDetail = {
    order_detail_id: number;
    event_id: number;
    event_name: string;
    event_date: Date | null;
    product_id: number;
    product_name: string;
    ticket_quantity: number;
    ticket_price: Money;
    ticket_vat: Money;
    ticket_type: number;
    scan_amount: number;
    bundle: boolean;
};

/** The added order. Money uses the currency the order was added with. */
export type AddOrderResponse = {
    added: string;
    id: number;
    order_uuid: string;
    order_detail: AddedOrderDetail[];
    ticket: OrderTicket[];
    payment_provider_id: string;
    download_link: string;
    seat_reservation_token: string;
};

export type InstalmentPaymentIntent = {
    PaymentIntentKey: string;
    PaymentIntentKeySecret: string;
    /** In minor units, e.g. cents */
    PaymentIntentAmount: number;
    plan: {
        months: number;
        deposit_percent: number;
        deposit_amount: number;
        fee: number;
        debit_day: number;
        monthly_amount: number;
        total_amount: number;
        next_debit_date: string;
    };
};

/** Payment intent fields are only sent when `paymentintent` was requested */
export type PaymentStatusResponse = {
    updated: string;
    id: number;
    ticket: OrderTicket[];
    PaymentIntentKey?: string;
    PaymentIntentKeySecret?: string;
    /** In minor units, e.g. cents */
    PaymentIntentAmount?: number;
    PaymentIntentMethods?: string[];
    StripeAccount?: string;
    StripeFTPublicKey?: string;
    StripeAccountMessage?: string;
    /** Only when FT Instalment plans are available */
    StripeInstallmentPaymentIntents?: InstalmentPaymentIntent[];
    payment_return?: unknown[];
};

export type HandlingFeeResponse = {
    result: string;
    data: { delivery_id: number; quantity: number };
    delivery: {
        id: number;
        type: string;
        amount: Money;
        vat: Money;
        qty: number;
        full_amount: Money;
        eticket_send: boolean;
    };
};

/**
 * Each item describes one change (e.g. `{ "detail inserted": "order", action: "add", … }`),
 * followed by the order (`{ id, order_uuid, order_token, … }`). Returned as the API sends it.
 */
export type CartResponse = Record<string, unknown>[];

export type OrderSummaryBarcode = {
    barcode_ean13: string;
    barcode_external: string | null;
    seat: string | null;
    /** e.g. "1 of 1" */
    counter: string;
};

export type OrderSummaryDetail = {
    id: number;
    event: string;
    event_date: Date | null;
    event_name_live: string;
    event_date_live: Date | null;
    product_type_name: string;
    product_area_name: string;
    product_category_name: string;
    quantity: number;
    barcode: OrderSummaryBarcode[];
};

export type OrderSummary = {
    id: number;
    order_uuid: string;
    account_uuid: string | null;
    external_code: string | null;
    status: string;
    order_date: Date | null;
    order_email: string;
    order_amount: Money;
    title: string | null;
    first_name: string;
    second_name: string;
    venue_name: string;
    detail: OrderSummaryDetail[];
    ticket_count: number;
};
