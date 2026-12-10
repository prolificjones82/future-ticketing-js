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

export class AccountPublic extends Client {
    loginCustomer = async (data: LoginCustomerRequest): Promise<TokenResponse> => {
        if (!data.client_uuid) {
            data.client_uuid = this.getClientUUID();
        }

        return await this.makeRequest<TokenResponse>('post', '/public/login/customer', data);
    };

    registerCustomer = async (data: RegisterCustomerRequest): Promise<RegisterCustomerResponse> => {
        if (!data.client_uuid) {
            data.client_uuid = this.getClientUUID();
        }

        return await this.makeRequest<RegisterCustomerResponse>(
            'post',
            '/public/login/customer/create',
            data,
        );
    };

    forgottenPassword = async (
        data: ForgottenPasswordRequest,
    ): Promise<ForgottenPasswordResponse> => {
        if (!data.client_uuid) {
            data.client_uuid = this.getClientUUID();
        }

        return await this.makeRequest<ForgottenPasswordResponse>(
            'post',
            '/public/login/customer/forgotpass',
            data,
        );
    };

    resetPassword = async (data: ResetPasswordRequest): Promise<ResetPasswordResponse> => {
        if (!data.client_uuid) {
            data.client_uuid = this.getClientUUID();
        }

        return await this.makeRequest<ResetPasswordResponse>(
            'post',
            '/public/login/customer/resetpass',
            data,
        );
    };
}
