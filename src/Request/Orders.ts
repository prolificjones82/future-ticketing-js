import { OrderExpandType } from '../Types/Orders.js';
import { FutureTicketingRequest } from './FutureTicketingRequest.js';

/** A line item when adding an order */
export interface OrderDetailRequest {
    event_id: number;
    product_id: number;
    product_price: number;
    product_vat?: number;
    quantity: number;
    /** 1 = product (default), 2 = additional charge (e.g. handling fee), 3 = voucher code, 4 = donation */
    detail_type_id?: number;
    /** Full seat designation for a seated event */
    seat?: string;
    /** "Seat" or "General Admission"; required with `seat` */
    seat_type?: string;
}

/** Customer and payment fields shared by adding and updating an order */
interface OrderFields {
    /** User making the order: an ID, the full username, or 0 for none */
    user_id?: number | string;
    /** Unique reference for the order; generated if not sent */
    payment_id?: string;
    status_id?: number;
    /** Defaults to 4 (API) */
    sales_channel_id?: number;
    /** Sent as `Y-m-d H:i` in the configured time zone; generated if not sent */
    order_date_time?: Date;
    order_amount?: number;
    order_title?: string;
    first_name?: string;
    second_name?: string;
    order_email?: string;
    order_company?: string;
    address1?: string;
    address2?: string;
    address3?: string;
    address4?: string;
    address5?: string;
    address6?: string;
    county?: string;
    postcode?: string;
    phone?: string;
    country_id?: number;
    delivery_id?: number;
    site_id?: number;
    venue_id?: number;
    payment_method_id?: number;
    payment_provider?: string;
    payment_result?: string;
    accept_terms?: number;
    accept_moreinfo?: number;
    accept_moreinfo2?: number;
    seat_reservation_token?: string;
    /** 1 = check there's capacity before adding */
    check_capacity?: number;
    /** 1 = add any product handling fees automatically */
    product_handling_fee?: number;
}

export interface AddOrderRequest extends OrderFields, FutureTicketingRequest {
    user_id: number | string;
    status_id: number;
    delivery_id: number;
    site_id: number;
    payment_method_id: number;
    /** ISO 4217 code, e.g. "EUR" */
    currency: string;
    user_order_detail: OrderDetailRequest[];
}

/** A line item when updating an order; send `delete: 'Yes'` to remove it */
export interface UpdateOrderDetailRequest {
    /** Order detail ID of an existing line; omit to add a new line */
    id?: number;
    event_id?: number;
    product_id?: number;
    quantity?: number;
    product_price?: number;
    product_vat?: number;
    delete?: 'Yes';
}

export interface OrderExtraDetailRequest {
    /** ID of an existing extra field value; omit to add one */
    id?: number;
    extra_field_id: number;
    extra_field_value: string;
    ticket_id?: number;
}

/** Only the fields being changed need to be sent */
export interface UpdateOrderRequest extends OrderFields, FutureTicketingRequest {
    user_order_detail?: UpdateOrderDetailRequest[];
    extra_detail?: OrderExtraDetailRequest[];
}

/** A product to add to an order's cart */
export interface CartItem {
    event_id: number;
    product_id: number;
    quantity: number;
    product_price?: number;
    product_vat?: number;
    check_capacity?: number;
    product_handling_fee?: number;
}

/** A change to the quantity of an order detail line in the cart */
export interface CartUpdateItem {
    /** Order detail ID */
    id: number;
    event_id: number;
    product_id: number;
    quantity: number;
}

export interface HandlingFeeRequest extends FutureTicketingRequest {
    /** Charges ID */
    delivery_id: number;
    quantity: number;
}

export interface PaymentStatusRequest extends FutureTicketingRequest {
    status_id: number;
    payment_method_id?: number;
    payment_provider?: string;
    payment_result?: string;
    /** Needed to book reserved seats, with status 4 (Payment Accepted) */
    seat_reservation_token?: string;
    /** 1 = email the customer a receipt */
    send_email?: number;
    /** 0 = don't attach etickets to the email */
    send_eticket?: number;
    /** 0 = zero the product / order values the customer sees */
    show_price?: number;
    /**
     * Stripe Payment Intent: "1" creates one (also used for FT Instalments and Event Category
     * Subscriptions), a `pi_…` id updates an existing one
     */
    paymentintent?: string;
    paymentintent_method?: string[];
    /** "true" to book seats on a 0 amount order, or when not using FT Payments */
    bookseat?: string;
    payment_request?: number;
    payment_request_options?: Record<string, unknown>;
    /** Links this order to a previous one, which is set to status 29 (Order Updated) */
    previous_order_id?: number;
    email_confirmation_template?: string;
    email_confirmation_html?: string;
}

export interface OrderSearchParams extends FutureTicketingRequest {
    order_id?: number;
    order_uuid?: string;
    email?: string;
    account_id?: number;
    first_name?: string;
    second_name?: string;
    company?: string;
    /** Sent as `Y-m-d` in the configured time zone */
    start_date?: Date;
    /** Sent as `Y-m-d` in the configured time zone */
    end_date?: Date;
    /** Sent as `Y-m-d` in the configured time zone */
    updated_since?: Date;
    /** Use the account's time zone when searching by dates */
    local_date?: boolean;
    /** Also return orders without tickets (e.g. product, membership or donation only) */
    include_orders_without_tickets?: boolean;
    /** Only orders after this order ID (before it with `dir` 'desc'), for paging large results */
    after_id?: number;
    order_status_id?: number | number[];
    /** 1 = only active / paid orders */
    valid_order?: number;
    barcode?: string;
    external_barcode?: string;
    external_code?: string;
    event_id?: number;
    product_category_id?: number;
    paynow_token?: string;
    expand?: OrderExpandType[];
}

export interface OrderSummaryParams extends FutureTicketingRequest {
    order_uuid?: string;
    order_id?: number;
    email?: string;
    barcode?: string;
    delivery_method?: number[];
    ignore_product?: number[];
    /** 1 = return all orders and tickets, whatever their status */
    all_orders?: number;
}
