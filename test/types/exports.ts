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
import type {
    AddOrderRequest,
    AddOrderResponse,
    CartItem,
    CartResponse,
    CartUpdateItem,
    HandlingFeeResponse,
    OrderExpandType,
    OrderResponse,
    OrderSearchParams,
    OrderSummary,
    PaymentStatusRequest,
    PaymentStatusResponse,
    PreviousOrder,
    UpdateOrderRequest,
} from '@prolificjones82/future-ticketing-js';
import type {
    AccountExpandType,
    AccountSearchParams,
    AccountStatusResponse,
    ActiveTicket,
    ActiveTicketExpandType,
    ActiveTicketsRequest,
    ActiveTicketsResponse,
    AddAccountRequest,
    AddAccountResponse,
    AnonymiseResponse,
    CustomerAccount,
    EventCategory,
    EventCategoryType,
    EventGroup,
    EventTicketEntryResponse,
    EventTransferSummary,
    RewardsParams,
    RewardsResponse,
    RewardTransaction,
    ScannedTicket,
    TicketTransferRequest,
    TicketTransferResponse,
} from '@prolificjones82/future-ticketing-js';
import { Account, Events, Order } from '@prolificjones82/future-ticketing-js';

// The exported types match what the methods take and return
declare const account: Account;
declare const events: Events;

export const checks = async () => {
    const search: EventSearchParams = { start_date: new Date(), expand: ['artist'] };
    const list: PaginatedResponse<EventResponse> = await events.listEvents(search);
    const event: EventBase = list.data[0];
    const product: EventProduct = list.data[0].product[0];
    const single: SingleEventResponse = await events.getEvent(1);
    const entryProduct: SingleEventProduct = single.event_product[0];
    const stile: Stile = single.stile[0];

    const address: AddressRequest = { address1: '1 Example Street', country: 1 };
    const added: AddCustomerAddressResponse = await account.addCustomerAddress(10, address);
    const update: UpdateAddressRequest = { ...address, update_active_order: true };
    const updated: UpdatedResponse = await account.updateCustomerAddress(10, 5, update);
    const customer: UpdateCustomerRequest = { first_name: 'Taylor' };
    const fetched: CustomerAddress = await account.getCustomerAddress(10, 5);
    const addresses: PaginatedResponse<CustomerAddress> = await account.listCustomerAddresses(10);
    const customerUpdated: UpdatedResponse = await account.updateCustomerAccount(10, customer);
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

    const accountExpand: AccountExpandType = 'address';
    const accountSearch: AccountSearchParams = { email: 'a@b.test', expand: [accountExpand] };
    const accounts: PaginatedResponse<CustomerAccount> =
        await account.searchCustomerAccounts(accountSearch);
    const customerAccount: CustomerAccount = await account.getCustomerAccount(1);
    const newAccount: AddAccountRequest = {
        email: 'a@b.test',
        title: 'Mr',
        first_name: 'A',
        second_name: 'B',
    };
    const addedAccount: AddAccountResponse = await account.addCustomerAccount(newAccount);
    const ticketExpand: ActiveTicketExpandType = 'pending_transfer';
    const ticketsRequest: ActiveTicketsRequest = { account_uuid: 'uuid', expand: [ticketExpand] };
    const tickets: ActiveTicketsResponse = await account.listActiveTickets(ticketsRequest);
    const activeTicket: ActiveTicket = tickets.data.active[0];
    const transferRequest: TicketTransferRequest = { account_uuid: 'uuid', ticket_id: 1 };
    const transfer: TicketTransferResponse = await account.checkTicketTransfer(transferRequest);
    const rewardsParams: RewardsParams = { expand: ['balance'] };
    const rewards: RewardsResponse = await account.listRewards(1, rewardsParams);
    const reward: RewardTransaction = rewards.data[0];
    const accountStatus: AccountStatusResponse = await account.checkAccountStatus({ email: 'a' });
    const anonymised: AnonymiseResponse = await account.anonymiseCustomer({ account_id: 1 });
    const ticketEntry: EventTicketEntryResponse = await events.getEventTicketEntry(1);
    const scan: ScannedTicket = ticketEntry.scanned[0];
    const groups: EventGroup[] = await events.listEventGroups();
    const categoryTypes: EventCategoryType[] = await events.listEventCategoryTypes();
    const categories: EventCategory[] = await events.listEventCategories();
    const transferSummary: EventTransferSummary = await events.getEventTransferSummary(1);

    const orderApi = new Order();
    const expandOrder: OrderExpandType = 'order_balance';
    const orderSearch: OrderSearchParams = { email: 'a@b.test', expand: [expandOrder] };
    const orders: PaginatedResponse<OrderResponse> = await orderApi.search.search(orderSearch);
    const one: OrderResponse = await orderApi.search.byId(1);
    const summaries: PaginatedResponse<OrderSummary> = await orderApi.search.summary({
        order_id: 1,
    });
    const previous: PaginatedResponse<PreviousOrder> = await orderApi.renewals.previous('a@b.test');
    const renewKey: string = await orderApi.renewals.renewKey('a@b.test');
    const newOrder: AddOrderRequest = {
        user_id: 0,
        status_id: 1,
        currency: 'EUR',
        delivery_id: 1,
        site_id: 1,
        payment_method_id: 1,
        user_order_detail: [{ event_id: 1, product_id: 2, product_price: 5, quantity: 1 }],
    };
    const addedOrder: AddOrderResponse = await orderApi.create.add(newOrder);
    const orderUpdate: UpdateOrderRequest = { address1: 'x' };
    const orderUpdated: UpdatedResponse = await orderApi.create.update(1, orderUpdate);
    const cartItems: CartItem[] = [{ event_id: 1, product_id: 2, quantity: 1 }];
    const cartUpdates: CartUpdateItem[] = [{ id: 1, event_id: 1, product_id: 2, quantity: 2 }];
    const cart: CartResponse = await orderApi.create.addToCart('uuid', cartItems);
    await orderApi.create.updateCart('uuid', cartUpdates);
    const fee: HandlingFeeResponse = await orderApi.create.updateHandlingFee(1, {
        delivery_id: 6,
        quantity: 1,
    });
    const status: PaymentStatusRequest = { status_id: 4, paymentintent: '1' };
    const paid: PaymentStatusResponse = await orderApi.create.updatePaymentStatus(1, status);

    return [
        event,
        product,
        entryProduct,
        stile,
        added,
        updated,
        customer,
        fetched,
        addresses,
        customerUpdated,
        orders,
        one,
        summaries,
        previous,
        renewKey,
        addedOrder,
        orderUpdated,
        cart,
        fee,
        paid,
        accounts,
        customerAccount,
        addedAccount,
        activeTicket,
        transfer,
        reward,
        accountStatus,
        anonymised,
        scan,
        groups,
        categoryTypes,
        categories,
        transferSummary,
    ];
};
