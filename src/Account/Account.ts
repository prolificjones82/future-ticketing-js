import { PrivateClient } from '../Client/index.js';
import {
    AccountStatusResponse,
    ActiveTicketsResponse,
    AddAccountResponse,
    AddCustomerAddressResponse,
    AnonymiseResponse,
    CustomerAccount,
    RewardsResponse,
    TicketTransferResponse,
    UpdatedPasswordResponse,
    UpdatedResponse,
} from '../Response/Types/Account.js';
import {
    AccountAddressRequest,
    AccountCategoryInput,
    AccountSearchParams,
    AccountStatusRequest,
    ActiveTicketsRequest,
    AddAccountRequest,
    AddressRequest,
    AnonymiseRequest,
    ChangePasswordRequest,
    RewardsParams,
    TicketTransferRequest,
    UpdateAddressRequest,
    UpdateCustomerRequest,
} from '../Request/Account.js';
import { FT_DATETIME_FORMAT } from '../Constants.js';
import {
    ApiActiveTicketsResponse,
    ApiAddAccountResponse,
    ApiCustomerAccount,
    ApiRewardsResponse,
    ApiTicketTransferResponse,
} from '../Types/Account.js';
import { CustomerAddress } from '../Types/Address.js';
import { PaginatedResponse } from '../Response/PaginatedResponse.js';
import { OrderDirection } from '../Types/Ordering.js';
import {
    firstResult,
    formatDate,
    numericPathSegment,
    pathSegment,
    toAccountSearchBody,
    toActiveTicketsResponse,
    toAddAccountBody,
    toAddAccountResponse,
    toCustomerAccount,
    toRewardsResponse,
    toTicketTransferResponse,
    withNumericId,
} from '../Functions.js';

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
        customerId: number | string,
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
        accountId: number | string,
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
    getCustomerAddress = async (
        accountId: number | string,
        addressId: number | string,
    ): Promise<CustomerAddress> => {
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
        accountId: number | string,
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
        accountId: number | string,
        addressId: number | string,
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

    /** Customer accounts, a page at a time. `order` is the field to sort by. */
    listCustomerAccounts = async (
        page: number = 1,
        limit: number = 20,
        order: string = 'id',
    ): Promise<PaginatedResponse<CustomerAccount>> => this.accountPage('get', page, limit, order);

    /** Search customer accounts. `order` is the field to sort by. */
    searchCustomerAccounts = async (
        params: AccountSearchParams = {},
        page: number = 1,
        limit: number = 20,
        order: string = 'id',
    ): Promise<PaginatedResponse<CustomerAccount>> =>
        this.accountPage('post', page, limit, order, params);

    /**
     * @throws Error when the API returns no account
     */
    getCustomerAccount = async (accountId: number | string): Promise<CustomerAccount> => {
        const timeZone = this.getTimeZone();
        const id = numericPathSegment(accountId, 'accountId');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<ApiCustomerAccount | ApiCustomerAccount[]>(
            'get',
            `private/account/get/${id}`,
        );

        return toCustomerAccount(firstResult(response), timeZone);
    };

    addCustomerAccount = async (account: AddAccountRequest): Promise<AddAccountResponse> => {
        const timeZone = this.getTimeZone();
        await this.generateAuthHeaders();
        // A single result has a `data` key next to its other fields, so keep it all
        const response = await this.makeRawRequest<ApiAddAccountResponse | ApiAddAccountResponse[]>(
            'post',
            'private/account/add',
            { account: [toAddAccountBody(account, timeZone)] },
        );

        return toAddAccountResponse(firstResult(response), timeZone);
    };

    /**
     * Link categories to a customer. With `overwrite`, the customer's current categories are
     * replaced; otherwise categories they don't have yet are added.
     */
    updateCustomerCategories = async (
        customerId: number | string,
        categories: AccountCategoryInput[],
        overwrite: boolean = false,
    ): Promise<UpdatedResponse[]> => {
        const timeZone = this.getTimeZone();
        const id = numericPathSegment(customerId, 'customerId');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<ApiUpdatedResponse | ApiUpdatedResponse[]>(
            'post',
            `private/account/${id}/category/update`,
            {
                accountcategory: categories.map(({ added, ...category }) =>
                    added
                        ? { ...category, added: formatDate(added, FT_DATETIME_FORMAT, timeZone) }
                        : category,
                ),
                overwrite,
            },
        );

        return (Array.isArray(response) ? response : [response]).map(withNumericId);
    };

    /** A customer's active tickets, and with `expand`, their ticket transfers */
    listActiveTickets = async (params: ActiveTicketsRequest): Promise<ActiveTicketsResponse> => {
        const timeZone = this.getTimeZone();
        await this.generateAuthHeaders();
        // `transfer` sits next to `data`, so keep the whole response
        const response = await this.makeRawRequest<ApiActiveTicketsResponse>(
            'post',
            'private/account/activeticket',
            params,
        );

        return toActiveTicketsResponse(response, timeZone);
    };

    /** The transfer status of one of a customer's tickets */
    checkTicketTransfer = async (
        params: TicketTransferRequest,
    ): Promise<TicketTransferResponse> => {
        const timeZone = this.getTimeZone();
        await this.generateAuthHeaders();
        const response = await this.makeRawRequest<ApiTicketTransferResponse>(
            'post',
            'private/transfer/checkticket',
            params,
        );

        return toTicketTransferResponse(response, timeZone);
    };

    /** A customer's FT Rewards transactions, a page at a time */
    listRewards = async (
        accountId: number | string,
        params: RewardsParams = {},
        page: number = 1,
        limit: number = 20,
        order: OrderDirection = 'asc',
    ): Promise<RewardsResponse> => {
        const timeZone = this.getTimeZone();
        const money = this.getMoneyFormat();
        const path = [
            'private/account',
            numericPathSegment(accountId, 'accountId'),
            'rewards',
            numericPathSegment(page, 'page'),
            numericPathSegment(limit, 'limit'),
            pathSegment(order, 'order'),
        ].join('/');
        await this.generateAuthHeaders();
        const response = await this.makeRawRequest<ApiRewardsResponse>(
            'post',
            path,
            toAccountSearchBody(params, timeZone),
        );

        return toRewardsResponse(response, timeZone, money);
    };

    /** Whether a customer is banned, by email address or mobile number */
    checkAccountStatus = async (params: AccountStatusRequest): Promise<AccountStatusResponse> => {
        await this.generateAuthHeaders();
        const { query: _query, ...status } = await this.makeRawRequest<
            AccountStatusResponse & { query?: unknown }
        >('post', 'private/account/accountstatus', params);

        return status;
    };

    /** Anonymise a customer's personal data, by account ID, order ID or both */
    anonymiseCustomer = async (params: AnonymiseRequest): Promise<AnonymiseResponse> => {
        await this.generateAuthHeaders();
        const { query: _query, ...result } = await this.makeRawRequest<
            Record<string, unknown> & { query?: unknown }
        >('post', 'private/account/anonymise', params);

        return {
            ...result,
            order_anonymised: Number(result.order_anonymised),
            account_address_anonymised: Number(result.account_address_anonymised),
        } as AnonymiseResponse;
    };

    private async accountPage(
        method: 'get' | 'post',
        page: number,
        limit: number,
        order: string,
        params?: AccountSearchParams,
    ): Promise<PaginatedResponse<CustomerAccount>> {
        const timeZone = this.getTimeZone();
        const path = [
            'private/account',
            numericPathSegment(page, 'page'),
            numericPathSegment(limit, 'limit'),
            pathSegment(order, 'order'),
        ].join('/');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<PaginatedResponse<ApiCustomerAccount>>(
            method,
            path,
            params && toAccountSearchBody(params, timeZone),
        );

        return {
            ...response,
            data: response.data.map((account) => toCustomerAccount(account, timeZone)),
        };
    }
}
