import {
    ActiveTicketsResponse,
    AddAccountResponse,
    CustomerAccount,
    RewardsResponse,
    TicketTransferResponse,
} from '../Response/Types/Account.js';
import { ApiShape } from './Api.js';

export type AccountExpandType =
    | 'account_category'
    | 'account_category_active'
    | 'address'
    | 'company'
    | 'extra_field'
    | 'voucher_card'
    | 'age'
    | 'sales_summary'
    | 'account_links';

export type ActiveTicketExpandType =
    | 'ticket_data'
    | 'ignore_already_accepted'
    | 'pending_accept'
    | 'pending_transfer'
    | 'transferred'
    | 'rejected';

/** As the API sends it, including the password hash the SDK removes */
export type ApiCustomerAccount = ApiShape<CustomerAccount> & { password?: string };
export type ApiAddAccountResponse = ApiShape<AddAccountResponse>;
export type ApiActiveTicketsResponse = ApiShape<ActiveTicketsResponse>;
export type ApiTicketTransferResponse = ApiShape<TicketTransferResponse>;
/** As the API sends it, including the echo of the request that the SDK drops */
export type ApiRewardsResponse = ApiShape<RewardsResponse> & { query?: unknown };
