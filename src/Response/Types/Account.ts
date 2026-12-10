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
