import { CustomerAddress } from '../Types/Address.js';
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

export interface UpdateCustomerRequest extends FutureTicketingRequest {
    email: string;
    password?: string;
    firstName: string;
    lastName: string;
    mobile: string;
}

export interface AccountAddressRequest extends FutureTicketingRequest {
    accountaddress: Array<CustomerAddress>;
}

export interface ChangePasswordRequest extends FutureTicketingRequest {
    account_uuid: string;
    new_password: string;
    confirm_password: string;
}
