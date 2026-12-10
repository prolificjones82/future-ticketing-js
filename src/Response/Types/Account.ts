import { CustomerAddress } from '../../Types/Address.js';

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

export type UpdatedPasswordResponse = ResetPasswordResponse;

export type UpdatedResponse = {
    updated: string;
    id: number;
};

export type AddCustomerAddressResponse = {
    added: string;
    id: number;
    data: CustomerAddress;
};

export type GetCustomerAddressResponse = {
    data: CustomerAddress[];
};
