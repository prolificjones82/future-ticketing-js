import { PrivateClient } from '../Client';
import {
    AddCustomerAddressResponse,
    GetCustomerAddressResponse,
    UpdatedPasswordResponse,
    UpdatedResponse,
} from '../Response/Types/Account';
import {
    AccountAddressRequest,
    ChangePasswordRequest,
    UpdateCustomerRequest,
} from '../Request/Account';
import { CustomerAddress } from '../Types/Address';
import { PaginatedResponse } from '../Response/PaginatedResponse';
import { OrderDirection } from '../Types/Ordering';

export class Account extends PrivateClient {
    changePassword = async (data: ChangePasswordRequest): Promise<UpdatedPasswordResponse> => {
        this.generateAuthHeaders();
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
        this.generateAuthHeaders();
        return await this.makeRequest<UpdatedResponse>(
            'put',
            `/private/account/update/${customerId}`,
            data,
        );
    };

    listCustomerAddresses = async (
        accountId: string,
        page: number = 1,
        limit: number = 20,
        order: OrderDirection = 'asc',
    ): Promise<PaginatedResponse<CustomerAddress>> => {
        this.generateAuthHeaders();
        return await this.makeRequest<PaginatedResponse<CustomerAddress>>(
            'get',
            `/private/account/${accountId}/address/${page}/${limit}/${String(order)}`,
        );
    };

    getCustomerAddress = async (
        accountId: string,
        addressId: string,
    ): Promise<GetCustomerAddressResponse> => {
        this.generateAuthHeaders();
        return await this.makeRequest<GetCustomerAddressResponse>(
            'get',
            `private/account/${accountId}/address/get/${addressId}`,
        );
    };

    addCustomerAddress = async (
        accountId: string,
        data: CustomerAddress,
    ): Promise<AddCustomerAddressResponse> => {
        this.generateAuthHeaders();

        return await this.makeRequest<AddCustomerAddressResponse>(
            'put',
            `/private/account/${accountId}/address/add`,
            { accountaddress: [data] } as AccountAddressRequest,
        );
    };

    updateCustomerAddress = async (
        accountId: string,
        addressId: string,
    ): Promise<UpdatedResponse> => {
        this.generateAuthHeaders();
        return await this.makeRequest<UpdatedResponse>(
            'get',
            `private/account/${accountId}/address/update/${addressId}`,
        );
    };
}
