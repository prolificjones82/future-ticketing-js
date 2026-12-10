import type { Money } from '../../Types/Money.js';

export type RegisterCustomerResponse = {
    created: boolean;
    account_uuid?: string;
};

export type ForgottenPasswordResponse = {
    sent: boolean;
};

export type ResetPasswordResponse = {
    reset: boolean;
};

export type UpdatedPasswordResponse = {
    sent: boolean;
};

export type CustomerLoginResponse = {
    token: string;
    expire: string;
    account_id: number;
};

export type UpdatedResponse = {
    /** What was updated, e.g. "account" or "accountaddress" */
    updated: string;
    id: number;
};

export type AddCustomerAddressResponse = {
    /** "accountaddress" */
    added: string;
    id: number;
    data: {
        id: number;
        uuid: string;
    };
};

/** A customer account. The SDK removes the password hash the API sends. */
export type CustomerAccount = {
    id: number;
    external_id: string | null;
    legacy_id?: string | null;
    company_id?: number | null;
    uuid: string;
    email: string;
    title: string;
    job_title?: string | null;
    first_name: string;
    second_name: string;
    phone?: string | null;
    mobile?: string | null;
    /** Date of birth, at midnight in the configured time zone */
    dob?: Date | null;
    more_info: boolean;
    more_info2: boolean;
    more_info3?: boolean;
    more_info4?: boolean;
    added: Date | null;
    last_order_id?: number | null;
    last_order_date?: Date | null;
    parent_account?: number | null;
    archived: boolean;
    order_block?: boolean;
    order_block_reason?: string | null;
    edited?: Date | null;
    gender?: string | null;
    push_subscription?: string | null;
    gdpr_anonymised?: boolean;
    metadata?: string | null;
};

export type AddAccountResponse = {
    /** "account" */
    added: string;
    email: string;
    id: number;
    data: {
        id: number;
        uuid: string;
        added: Date | null;
        /** `added` is the new address's ID */
        address: { address1: string; added: number }[];
        /** "added" when a company was created */
        company: string;
        /** `added` is the new category link's ID */
        category: { category: number; added: number }[];
    };
};

export type ActiveTicket = {
    order_id: number;
    order_uuid: string;
    order_status_id?: number;
    ticket_id: number;
    ticket_uuid: string;
    product_id: number;
    account_id: number;
    account_id_set: number | null;
    barcode: string;
    external_barcode: string | null;
    seat: string;
    first_name: string;
    last_name: string;
    product_name: string;
    product_category_id: number;
    product_category_name: string;
    product_type_id: number;
    club_icon?: {
        home: { id: string; name: string; image: string };
        away: { id: string; name: string; image: string };
    };
    allow_wallet: boolean;
    allow_android: boolean;
    allow_ios: boolean;
    /** Transfer fields, on the pending and transferred lists */
    transfer_first_name?: string;
    transfer_last_name?: string;
    transfer_uuid?: string;
    transfer_ticket_uuid?: string;
    transfer_started?: Date | null;
};

export type ActiveTicketsResponse = {
    /** Whether any ticket transfers were found */
    transfer: boolean;
    data: {
        active: ActiveTicket[];
        /** With the matching `expand` options */
        pending_accept?: ActiveTicket[];
        pending_transfer?: ActiveTicket[];
        transferred?: ActiveTicket[];
        rejected?: ActiveTicket[];
    };
};

export type TicketTransferResponse = {
    transfer: boolean;
    /** Not sent when there's no transfer */
    data?: {
        account_uuid: string;
        first_name: string;
        second_name: string;
        transfer_uuid: string;
        transfer_started: Date | null;
        transfer_extra: unknown;
        scans_available: number;
    };
    /** With `check_flow` */
    transfer_flow?: unknown[];
};

export type RewardTransaction = {
    id: number;
    account_id: number;
    category_id: number;
    order_id: number;
    status: number;
    points: number;
    value: Money;
    added_datetime: Date | null;
    /** null when the API sends "None" */
    expiry_date: Date | null;
    /** e.g. "Credit" */
    type: string;
};

export type RewardsResponse = {
    data: RewardTransaction[];
    currentpage: number;
    limit: number;
    total: number;
    page_count: number;
    /** With `expand: ['balance']` */
    balance?: number;
};

export type AccountStatusResponse = {
    status: 'banned' | 'notbanned';
    /** When banned */
    expiry?: string;
    /** When banned */
    note?: string;
};

export type AnonymiseResponse = {
    /** Number of orders anonymised */
    order_anonymised: number;
    /** Number of addresses anonymised */
    account_address_anonymised: number;
    /** "Anonymised" or "Not Anonymised" */
    account_anonymised: string;
};
