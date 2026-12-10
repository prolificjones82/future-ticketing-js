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
