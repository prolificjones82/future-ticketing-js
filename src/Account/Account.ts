import { PrivateClient } from '../Client/index.js';
import {
    AddCustomerAddressResponse,
    UpdatedPasswordResponse,
    UpdatedResponse,
} from '../Response/Types/Account.js';
import {
    AccountAddressRequest,
    AddressRequest,
    ChangePasswordRequest,
    UpdateAddressRequest,
    UpdateCustomerRequest,
} from '../Request/Account.js';
import { CustomerAddress } from '../Types/Address.js';
import { PaginatedResponse } from '../Response/PaginatedResponse.js';
import { OrderDirection } from '../Types/Ordering.js';
import { firstResult, numericPathSegment, pathSegment, withNumericId } from '../Functions.js';

/** As sent by the API, before IDs are converted to numbers */
type ApiUpdatedResponse = { updated: string; id: number | string };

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
        const response = await this.makeRequest<ApiUpdatedResponse | ApiUpdatedResponse[]>(
            'put',
            `/private/account/update/${id}`,
            data,
        );

        return withNumericId(firstResult(response));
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

    /**
     * @throws Error when the API returns no address
     */
    getCustomerAddress = async (accountId: string, addressId: string): Promise<CustomerAddress> => {
        const account = numericPathSegment(accountId, 'accountId');
        const address = numericPathSegment(addressId, 'addressId');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<CustomerAddress | CustomerAddress[]>(
            'get',
            `private/account/${account}/address/get/${address}`,
        );

        return firstResult(response);
    };

    addCustomerAddress = async (
        accountId: string,
        data: AddressRequest,
    ): Promise<AddCustomerAddressResponse> => {
        const account = numericPathSegment(accountId, 'accountId');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<
            AddCustomerAddressResponse | AddCustomerAddressResponse[]
        >('post', `/private/account/${account}/address/add`, {
            accountaddress: [data],
        } as AccountAddressRequest);

        return withNumericId(firstResult(response));
    };

    updateCustomerAddress = async (
        accountId: string,
        addressId: string,
        data: UpdateAddressRequest,
    ): Promise<UpdatedResponse> => {
        const account = numericPathSegment(accountId, 'accountId');
        const address = numericPathSegment(addressId, 'addressId');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<ApiUpdatedResponse | ApiUpdatedResponse[]>(
            'put',
            `private/account/${account}/address/update/${address}`,
            { accountaddress: [data] } as AccountAddressRequest,
        );

        return withNumericId(firstResult(response));
    };
}
