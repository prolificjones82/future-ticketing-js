import { Client } from '../Client/index.js';
import {
    CustomerLoginResponse,
    ForgottenPasswordResponse,
    RegisterCustomerResponse,
    ResetPasswordResponse,
} from '../Response/Types/Account.js';
import {
    ForgottenPasswordRequest,
    LoginCustomerRequest,
    RegisterCustomerRequest,
    ResetPasswordRequest,
} from '../Request/Account.js';
import { FutureTicketingPublicRequest } from '../Request/FutureTicketingRequest.js';

/**
 * @see https://external.futureticketing.ie/v1/#public-resources-account-access
 */
export class AccountPublic extends Client {
    /**
     * Copy the request, filling in `client_uuid` from config when the caller didn't supply one,
     * so the caller's object isn't modified
     */
    private withClientUUID<T extends FutureTicketingPublicRequest>(data: T): T {
        return { ...data, client_uuid: data.client_uuid || this.getClientUUID() };
    }

    /**
     * @see https://external.futureticketing.ie/v1/#public-resources-account-access-login-post
     */
    loginCustomer = async (data: LoginCustomerRequest): Promise<CustomerLoginResponse> => {
        return await this.makeRequest<CustomerLoginResponse>(
            'post',
            '/public/login/customer',
            this.withClientUUID(data),
        );
    };

    /**
     * @see https://external.futureticketing.ie/v1/#public-resources-account-access-register-post
     */
    registerCustomer = async (data: RegisterCustomerRequest): Promise<RegisterCustomerResponse> => {
        return await this.makeRequest<RegisterCustomerResponse>(
            'post',
            '/public/login/customer/create',
            this.withClientUUID(data),
        );
    };

    /**
     * @see https://external.futureticketing.ie/v1/#public-resources-account-access-forgotten-password-post
     */
    forgottenPassword = async (
        data: ForgottenPasswordRequest,
    ): Promise<ForgottenPasswordResponse> => {
        return await this.makeRequest<ForgottenPasswordResponse>(
            'post',
            '/public/login/customer/forgotpass',
            this.withClientUUID(data),
        );
    };

    /**
     * @see https://external.futureticketing.ie/v1/#public-resources-account-access-reset-password-post
     */
    resetPassword = async (data: ResetPasswordRequest): Promise<ResetPasswordResponse> => {
        return await this.makeRequest<ResetPasswordResponse>(
            'post',
            '/public/login/customer/resetpass',
            this.withClientUUID(data),
        );
    };
}
