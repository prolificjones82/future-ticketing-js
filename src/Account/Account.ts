import { PrivateClient } from '../Client/index.js';
import {
    AddCustomerAddressResponse,
    GetCustomerAddressResponse,
    UpdatedPasswordResponse,
    UpdatedResponse,
} from '../Response/Types/Account.js';
import {
    AccountAddressRequest,
    ChangePasswordRequest,
    UpdateCustomerRequest,
} from '../Request/Account.js';
import { CustomerAddress } from '../Types/Address.js';
import { PaginatedResponse } from '../Response/PaginatedResponse.js';
import { OrderDirection } from '../Types/Ordering.js';
import { numericPathSegment, pathSegment } from '../Functions.js';

export class Account extends PrivateClient {
    changePassword = async (data: ChangePasswordRequest): Promise<UpdatedPasswordResponse> => {
        await this.generateAuthHeaders();
        return await this.makeRequest<UpdatedPasswordResponse>(
            'post',
            '/private/account/customer/changepass',
            data,
        );
    };

    updateCustomerAccount = async (
        customerId: string,
        data: UpdateCustomerRequest,
    ): Promise<UpdatedResponse> => {
        const id = numericPathSegment(customerId, 'customerId');
        await this.generateAuthHeaders();
        return await this.makeRequest<UpdatedResponse>(
            'put',
            `/private/account/update/${id}`,
            data,
        );
    };

    listCustomerAddresses = async (
        accountId: string,
        page: number = 1,
        limit: number = 20,
        order: OrderDirection = 'asc',
    ): Promise<PaginatedResponse<CustomerAddress>> => {
        const path = [
            'private/account',
            numericPathSegment(accountId, 'accountId'),
            'address',
            numericPathSegment(page, 'page'),
            numericPathSegment(limit, 'limit'),
            pathSegment(order, 'order'),
        ].join('/');
        await this.generateAuthHeaders();
        return await this.makeRequest<PaginatedResponse<CustomerAddress>>('get', path);
    };

    getCustomerAddress = async (
        accountId: string,
        addressId: string,
    ): Promise<GetCustomerAddressResponse> => {
        const account = numericPathSegment(accountId, 'accountId');
        const address = numericPathSegment(addressId, 'addressId');
        await this.generateAuthHeaders();
        return await this.makeRequest<GetCustomerAddressResponse>(
            'get',
            `private/account/${account}/address/get/${address}`,
        );
    };

    addCustomerAddress = async (
        accountId: string,
        data: CustomerAddress,
    ): Promise<AddCustomerAddressResponse> => {
        const account = numericPathSegment(accountId, 'accountId');
        await this.generateAuthHeaders();

        return await this.makeRequest<AddCustomerAddressResponse>(
            'post',
            `/private/account/${account}/address/add`,
            { accountaddress: [data] } as AccountAddressRequest,
        );
    };

    updateCustomerAddress = async (
        accountId: string,
        addressId: string,
        data: CustomerAddress,
    ): Promise<UpdatedResponse> => {
        const account = numericPathSegment(accountId, 'accountId');
        const address = numericPathSegment(addressId, 'addressId');
        await this.generateAuthHeaders();
        return await this.makeRequest<UpdatedResponse>(
            'put',
            `private/account/${account}/address/update/${address}`,
            { accountaddress: [data] } as AccountAddressRequest
        );
    };
}
