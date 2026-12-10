import assert from 'node:assert/strict';
import test from 'node:test';
import {
    toAccountSearchBody,
    toActiveTicketsResponse,
    toAddAccountBody,
    toAddAccountResponse,
    toCustomerAccount,
    toRewardsResponse,
    toTicketTransferResponse,
} from '../dist/Functions.js';
import { Money } from '../dist/Types/Money.js';

const GBP = { currency: 'GBP', locale: 'en-GB' };
const iso = (date) => date?.toISOString() ?? null;

// From the API docs' account list sample, plus documented attributes
const apiAccount = {
    id: '1',
    external_id: null,
    uuid: 'c4d0a5a8-0000-0000-0000-000000000001',
    email: 'test@futureticketing.ie',
    password: '$2y$10$hash',
    title: 'Mr',
    first_name: 'Joe',
    second_name: 'Bloggs',
    dob: '1985-03-14',
    more_info: 1,
    more_info2: 0,
    added: '2020-01-01 15:00:00',
    last_order_id: '55',
    last_order_date: '2020-02-01 10:00:00',
    archived: 0,
    order_block: '1',
    gdpr_anonymised: '0',
};

test('toCustomerAccount removes the password hash and converts the account', () => {
    const account = toCustomerAccount(apiAccount, 'UTC');

    assert.equal('password' in account, false);
    assert.equal(account.id, 1);
    assert.equal(account.email, 'test@futureticketing.ie');
    assert.equal(account.more_info, true);
    assert.equal(account.more_info2, false);
    assert.equal(account.archived, false);
    assert.equal(account.order_block, true);
    assert.equal(account.gdpr_anonymised, false);
    assert.equal(account.last_order_id, 55);
    assert.equal(iso(account.added), '2020-01-01T15:00:00.000Z');
    assert.equal(iso(account.last_order_date), '2020-02-01T10:00:00.000Z');
    assert.equal(iso(account.dob), '1985-03-14T00:00:00.000Z');
    assert.equal(account.external_id, null);
});

test('toAccountSearchBody sends dates as Y-m-d in the time zone', () => {
    assert.deepEqual(
        toAccountSearchBody(
            {
                email: 'a@b.test',
                start_date: new Date(Date.UTC(2026, 9, 1, 23, 30)),
                end_date: new Date(Date.UTC(2026, 9, 5, 12)),
                updated_since: new Date(Date.UTC(2026, 0, 2, 23, 30)),
                archived: 'No',
            },
            'Europe/Dublin',
        ),
        {
            email: 'a@b.test',
            start_date: '2026-10-02',
            end_date: '2026-10-05',
            updated_since: '2026-01-02',
            archived: 'No',
        },
    );
});

test('toAddAccountBody formats dob, company and category dates', () => {
    assert.deepEqual(
        toAddAccountBody(
            {
                email: 'jimmy@example.test',
                title: 'Mr',
                first_name: 'Jimmy',
                second_name: 'Magee',
                dob: new Date(Date.UTC(1985, 2, 14)),
                address: [{ address1: '123 Main Street', country: 1 }],
                company: { name: 'Acme', added: new Date(Date.UTC(2026, 6, 10, 15, 15)) },
                category: [
                    { category_id: 3, added: new Date(Date.UTC(2026, 6, 10, 15, 15)) },
                    { category_id: 4 },
                ],
            },
            'Europe/Dublin',
        ),
        {
            email: 'jimmy@example.test',
            title: 'Mr',
            first_name: 'Jimmy',
            second_name: 'Magee',
            dob: '1985-03-14',
            address: [{ address1: '123 Main Street', country: 1 }],
            company: { name: 'Acme', added: '2026-07-10 16:15' },
            category: [{ category_id: 3, added: '2026-07-10 16:15' }, { category_id: 4 }],
        },
    );
});

test('toAddAccountResponse converts the added account', () => {
    const result = toAddAccountResponse(
        {
            added: 'account',
            email: 'jimmy@example.test',
            id: 9,
            data: {
                id: 9,
                uuid: '91cbb084-0af1-4511-bb08-776ff9439c8c',
                added: '2026-07-10 16:15:29',
                address: [{ address1: '123 Main Street', added: 11 }],
                company: 'added',
                category: [{ category: 3, added: '38' }],
            },
        },
        'UTC',
    );

    assert.equal(result.id, 9);
    assert.equal(iso(result.data.added), '2026-07-10T16:15:29.000Z');
    assert.deepEqual(result.data.address, [{ address1: '123 Main Street', added: 11 }]);
    assert.deepEqual(result.data.category, [{ category: 3, added: 38 }]);
    assert.equal(result.data.company, 'added');
});

const apiTicket = {
    order_id: '501',
    order_uuid: 'order-uuid',
    order_status_id: '4',
    ticket_id: '9001',
    ticket_uuid: 'ticket-uuid',
    product_id: '12',
    account_id: '36',
    account_id_set: null,
    barcode: '0012345678905',
    external_barcode: null,
    seat: 'Block A',
    first_name: 'Joe',
    last_name: 'Bloggs',
    product_name: 'Adult',
    product_category_id: '3',
    product_category_name: 'General',
    product_type_id: '1',
    allow_wallet: true,
    allow_android: true,
    allow_ios: false,
};

test('toActiveTicketsResponse converts each ticket list', () => {
    const result = toActiveTicketsResponse(
        {
            transfer: true,
            data: {
                active: [apiTicket],
                pending_transfer: [
                    {
                        ...apiTicket,
                        transfer_uuid: 't-uuid',
                        transfer_started: '2025-09-20 18:26:42',
                    },
                ],
            },
        },
        'UTC',
    );

    assert.equal(result.transfer, true);
    const [ticket] = result.data.active;
    assert.equal(ticket.order_id, 501);
    assert.equal(ticket.ticket_id, 9001);
    assert.equal(ticket.order_status_id, 4);
    assert.equal(ticket.barcode, '0012345678905', 'barcodes stay strings');
    assert.equal(ticket.account_id_set, null);
    assert.equal(ticket.allow_ios, false);
    assert.equal(iso(result.data.pending_transfer[0].transfer_started), '2025-09-20T18:26:42.000Z');
    assert.equal(result.data.transferred, undefined);
});

test('toTicketTransferResponse converts the transfer', () => {
    const result = toTicketTransferResponse(
        {
            transfer: true,
            data: {
                account_uuid: 'a-uuid',
                first_name: 'Joe',
                second_name: 'Bloggs',
                transfer_uuid: 't-uuid',
                transfer_started: '2026-05-25 09:28:00',
                transfer_extra: null,
                scans_available: '0',
            },
        },
        'UTC',
    );

    assert.equal(result.transfer, true);
    assert.equal(result.data.scans_available, 0);
    assert.equal(iso(result.data.transfer_started), '2026-05-25T09:28:00.000Z');
    assert.deepEqual(toTicketTransferResponse({ transfer: false }, 'UTC'), { transfer: false });
});

test('toRewardsResponse converts transactions and drops the query echo', () => {
    const result = toRewardsResponse(
        {
            data: [
                {
                    id: '1',
                    account_id: '123',
                    category_id: '2',
                    order_id: '55',
                    status: '20',
                    points: '2.00',
                    value: '0.50',
                    added_datetime: '2026-01-08 14:44',
                    expiry_date: 'None',
                    type: 'Credit',
                },
            ],
            currentpage: 1,
            limit: 10,
            page_count: 1,
            total: 1,
            query: { updated_since: '2026-01-01' },
            balance: '2.00',
        },
        'UTC',
        GBP,
    );

    assert.equal('query' in result, false);
    assert.equal(result.balance, 2);
    assert.equal(result.page_count, 1);
    const [transaction] = result.data;
    assert.equal(transaction.id, 1);
    assert.equal(transaction.status, 20);
    assert.equal(transaction.points, 2);
    assert.ok(transaction.value instanceof Money);
    assert.equal(transaction.value.format(), '£0.50');
    assert.equal(iso(transaction.added_datetime), '2026-01-08T14:44:00.000Z');
    assert.equal(transaction.expiry_date, null, '"None" becomes null');
});
