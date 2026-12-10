import { AccountExpandType, ActiveTicketExpandType } from '../Types/Account.js';
import { FutureTicketingPublicRequest, FutureTicketingRequest } from './FutureTicketingRequest.js';

export interface LoginCustomerRequest extends FutureTicketingPublicRequest {
    username: string;
    password: string;
}

export interface RegisterCustomerRequest extends FutureTicketingPublicRequest {
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    mobile: string;
}

export interface ForgottenPasswordRequest extends FutureTicketingPublicRequest {
    username: string;
    url: string;
}

export interface ResetPasswordRequest extends FutureTicketingPublicRequest {
    password_reset: string;
    password: string;
    confirm_password: string;
}

/** Only the fields being changed need to be sent */
export interface UpdateCustomerRequest extends FutureTicketingRequest {
    email?: string;
    password?: string;
    title?: string;
    first_name?: string;
    second_name?: string;
    job_title?: string;
    phone?: string;
    mobile?: string;
    /** Date of birth, `YYYY-MM-DD` */
    dob?: string;
    gender?: string;
    /** Marketing consent: 1 = yes, 0 = no */
    more_info?: number;
    more_info2?: number;
    more_info3?: number;
    more_info4?: number;
    /** 1 = archived, 0 = not */
    archived?: number;
}

/** An address as sent to the add / update address endpoints */
export interface AddressRequest extends FutureTicketingRequest {
    name?: string;
    address1: string;
    address2?: string;
    address3?: string;
    address4?: string;
    address5?: string;
    address6?: string;
    county?: string;
    postcode?: string;
    /** Future Ticketing country ID */
    country: number;
    phone?: string;
}

export interface UpdateAddressRequest extends AddressRequest {
    /** Also update future orders linked to this address */
    update_active_order?: boolean;
    /** 1 = archived, 0 = not */
    archived?: number;
}

export interface AccountAddressRequest extends FutureTicketingRequest {
    accountaddress: AddressRequest[];
}

export interface ChangePasswordRequest extends FutureTicketingRequest {
    account_uuid: string;
    new_password: string;
    confirm_password: string;
}

export interface AccountSearchParams extends FutureTicketingRequest {
    /** Sent as `Y-m-d` in the configured time zone */
    start_date?: Date;
    /** Sent as `Y-m-d` in the configured time zone */
    end_date?: Date;
    /** Sent as `Y-m-d` in the configured time zone */
    updated_since?: Date;
    account_id?: number;
    first_name?: string;
    second_name?: string;
    email?: string;
    postcode?: string;
    archived?: 'Yes' | 'No';
    /** Use with the `account_links` expand option */
    account_link_type?: string;
    expand?: AccountExpandType[];
}

/** An address to create with a new account */
export type AccountAddressInput = Partial<Omit<AddressRequest, 'name'>>;

export interface AccountCompanyInput {
    name?: string;
    external_id?: string;
    /** ID of an address to link to the company */
    address_id?: number;
    tax?: string;
    /** Sent as `Y-m-d H:i` in the configured time zone; defaults to now */
    added?: Date;
}

export interface AccountCategoryInput {
    category_id: number;
    /** Sent as `Y-m-d H:i` in the configured time zone; defaults to now */
    added?: Date;
}

export interface AddAccountRequest extends FutureTicketingRequest {
    email: string;
    /** Defaults to "temporary" if not sent */
    password?: string;
    title: string;
    first_name: string;
    second_name: string;
    external_id?: string;
    legacy_id?: string;
    /** ID of an existing company (use `company` to create one) */
    company_id?: number;
    job_title?: string;
    phone?: string;
    mobile?: string;
    /** Sent as `Y-m-d` in the configured time zone */
    dob?: Date;
    /** Marketing consent: 1 = yes, 0 = no */
    more_info?: number;
    more_info2?: number;
    more_info3?: number;
    more_info4?: number;
    archived?: number;
    order_block?: number;
    order_block_reason?: string;
    gender?: string;
    metadata?: string;
    address?: AccountAddressInput[];
    company?: AccountCompanyInput;
    category?: AccountCategoryInput[];
}

export interface ActiveTicketsRequest extends FutureTicketingRequest {
    account_uuid: string;
    event_id?: number;
    event_uuid?: string;
    /** Leave out tickets for these event UUIDs */
    ignore_event_uuid?: string | string[];
    /** Leave out pending transfers whose parent order is no longer active */
    ignore_inactive_parent_orders?: boolean;
    expand?: ActiveTicketExpandType[];
}

export interface TicketTransferRequest extends FutureTicketingRequest {
    account_uuid: string;
    ticket_id: number;
    /** Also return the transfer flow */
    check_flow?: boolean;
}

export interface RewardsParams extends FutureTicketingRequest {
    /** Sent as `Y-m-d` in the configured time zone */
    updated_since?: Date;
    expand?: 'balance'[];
}

export interface AccountStatusRequest extends FutureTicketingRequest {
    email?: string;
    mobile?: string;
}

/** Send `account_id`, `order_id` or both */
export interface AnonymiseRequest extends FutureTicketingRequest {
    account_id?: number;
    order_id?: number;
}
