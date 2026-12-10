/**
 * Compiled (not run) by `npm test`: fails if a public type stops being exported from the
 * package entry point. Imports the package by name, so it checks the built `dist/` typings.
 */
import type {
    AddCustomerAddressResponse,
    AddressRequest,
    ChangePasswordRequest,
    CustomerAddress,
    CustomerLoginResponse,
    EventBase,
    EventExpandType,
    EventProduct,
    EventResponse,
    EventSearchParams,
    ForgottenPasswordRequest,
    ForgottenPasswordResponse,
    LoginCustomerRequest,
    OrderDirection,
    OrderEvent,
    PaginatedResponse,
    RegisterCustomerRequest,
    RegisterCustomerResponse,
    ResetPasswordRequest,
    ResetPasswordResponse,
    SingleEventProduct,
    SingleEventResponse,
    Stile,
    UpdateAddressRequest,
    UpdateCustomerRequest,
    UpdatedPasswordResponse,
    UpdatedResponse,
} from '@prolificjones82/future-ticketing-js';
import { Account, Events } from '@prolificjones82/future-ticketing-js';

// The exported types match what the methods take and return
declare const account: Account;
declare const events: Events;

export const checks = async () => {
    const search: EventSearchParams = { start_date: new Date(), expand: ['artist'] };
    const list: PaginatedResponse<EventResponse> = await events.listEvents(search);
    const event: EventBase = list.data[0];
    const product: EventProduct = list.data[0].product[0];
    const single: SingleEventResponse = await events.getEvent('1');
    const entryProduct: SingleEventProduct = single.event_product[0];
    const stile: Stile = single.stile[0];

    const address: AddressRequest = { address1: '1 Example Street', country: 1 };
    const added: AddCustomerAddressResponse = await account.addCustomerAddress('10', address);
    const update: UpdateAddressRequest = { ...address, update_active_order: true };
    const updated: UpdatedResponse = await account.updateCustomerAddress('10', '5', update);
    const customer: UpdateCustomerRequest = { first_name: 'Taylor' };
    const fetched: CustomerAddress = await account.getCustomerAddress('10', '5');
    const changePassword: ChangePasswordRequest = {
        account_uuid: 'uuid',
        new_password: 'a',
        confirm_password: 'a',
    };
    const passwordChanged: UpdatedPasswordResponse = await account.changePassword(changePassword);

    const order: OrderDirection = 'desc';
    const eventOrder: OrderEvent = 'name';
    const expand: EventExpandType = 'organiser';

    const requests: [
        LoginCustomerRequest,
        RegisterCustomerRequest,
        ForgottenPasswordRequest,
        ResetPasswordRequest,
    ] = [
        { username: 'a', password: 'b' },
        { email: 'a', password: 'b', first_name: 'c', last_name: 'd', mobile: 'e' },
        { username: 'a', url: 'https://example.test' },
        { password_reset: 'a', password: 'b', confirm_password: 'b' },
    ];
    const responses: [
        CustomerLoginResponse,
        RegisterCustomerResponse,
        ForgottenPasswordResponse,
        ResetPasswordResponse,
    ] = [
        { token: 't', expire: 'e', account_id: 1 },
        { created: true },
        { sent: true },
        { reset: true },
    ];

    return [event, product, entryProduct, stile, added, updated, customer, fetched];
};
