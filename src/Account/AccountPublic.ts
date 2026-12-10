import { Client } from '../Client/index.js';
import {
    ForgottenPasswordResponse,
    RegisterCustomerResponse,
    ResetPasswordResponse,
} from '../Response/Types/Account.js';
import { TokenResponse } from '../Response/Types/TokenResponse.js';
import {
    ForgottenPasswordRequest,
    LoginCustomerRequest,
    RegisterCustomerRequest,
    ResetPasswordRequest,
} from '../Request/Account.js';
import { FutureTicketingPublicRequest } from '../Request/FutureTicketingRequest.js';

export class AccountPublic extends Client {
    /**
     * Copy the request, filling in `client_uuid` from config when the caller didn't supply one,
     * so the caller's object isn't modified
     */
    private withClientUUID<T extends FutureTicketingPublicRequest>(data: T): T {
        return { ...data, client_uuid: data.client_uuid || this.getClientUUID() };
    }

    loginCustomer = async (data: LoginCustomerRequest): Promise<TokenResponse> => {
        return await this.makeRequest<TokenResponse>(
            'post',
            '/public/login/customer',
            this.withClientUUID(data),
        );
    };

    registerCustomer = async (data: RegisterCustomerRequest): Promise<RegisterCustomerResponse> => {
        return await this.makeRequest<RegisterCustomerResponse>(
            'post',
            '/public/login/customer/create',
            this.withClientUUID(data),
        );
    };

    forgottenPassword = async (
        data: ForgottenPasswordRequest,
    ): Promise<ForgottenPasswordResponse> => {
        return await this.makeRequest<ForgottenPasswordResponse>(
            'post',
            '/public/login/customer/forgotpass',
            this.withClientUUID(data),
        );
    };

    resetPassword = async (data: ResetPasswordRequest): Promise<ResetPasswordResponse> => {
        return await this.makeRequest<ResetPasswordResponse>(
            'post',
            '/public/login/customer/resetpass',
            this.withClientUUID(data),
        );
    };
}
