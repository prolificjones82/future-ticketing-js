import assert from 'node:assert/strict';
import test from 'node:test';
import { Account } from '../dist/Account/Account.js';
import { AccountPublic } from '../dist/Account/AccountPublic.js';

process.env.FUTURE_TICKETING_BASE_URL = 'https://external.futureticketing.ie';
process.env.FUTURE_TICKETING_VERSION = 'v1';
process.env.FUTURE_TICKETING_CLIENT_UUID = 'client-uuid';

const accountAddress = {
    id: 5,
    account_id: 10,
    uuid: 'address-uuid',
    address1: '1 Example Street',
    address2: '',
    address3: '',
    address4: '',
    address5: '',
    address6: '',
    postcode: 'AB1 2CD',
    country_id: 1,
    country: 'United Kingdom',
    country_iso: 'GB',
    primary_address: 1,
    phone: 123456789,
    archived: 0,
};

async function withFetchResponse(responseJson, run) {
    const originalFetch = globalThis.fetch;
    const calls = [];

    globalThis.fetch = async (url, options) => {
        calls.push({ url, options });
        return new Response(JSON.stringify(responseJson));
    };

    try {
        return await run(calls);
    } finally {
        globalThis.fetch = originalFetch;
    }
}

function createPrivateAccount() {
    const account = new Account();
    account.generateAuthHeaders = async () => {};
    return account;
}

// Address request body, as documented for add / update
const addressRequest = {
    name: 'Home',
    address1: '1 Example Street',
    address2: '',
    county: 'Dublin',
    postcode: 'D18 X2R5',
    country: 1,
    phone: '01 4567890',
};

test('Account methods send expected API requests', async () => {
    const account = createPrivateAccount();
    const cases = [
        {
            call: () =>
                account.changePassword({
                    account_uuid: 'account-uuid',
                    new_password: 'new-password',
                    confirm_password: 'new-password',
                }),
            method: 'POST',
            path: '/private/account/customer/changepass',
            apiResponse: { sent: true },
            expected: { sent: true },
            body: {
                account_uuid: 'account-uuid',
                new_password: 'new-password',
                confirm_password: 'new-password',
            },
        },
        {
            call: () =>
                account.updateCustomerAccount('101', {
                    email: 'person@example.test',
                    first_name: 'Taylor',
                    second_name: 'Example',
                }),
            method: 'PUT',
            path: '/private/account/update/101',
            apiResponse: { data: [{ updated: 'account', id: '101' }] },
            expected: { updated: 'account', id: 101 },
            body: {
                email: 'person@example.test',
                first_name: 'Taylor',
                second_name: 'Example',
            },
        },
        {
            call: () => account.listCustomerAddresses('10', 2, 15, 'desc'),
            method: 'GET',
            path: '/private/account/10/address/2/15/desc',
            apiResponse: { data: [accountAddress], currentpage: 2, limit: 15, total: 1 },
            expected: { data: [accountAddress], currentpage: 2, limit: 15, total: 1 },
        },
        {
            call: () => account.getCustomerAddress('10', '5'),
            method: 'GET',
            path: 'private/account/10/address/get/5',
            apiResponse: { data: [accountAddress] },
            expected: accountAddress,
        },
        {
            call: () => account.addCustomerAddress('10', addressRequest),
            method: 'POST',
            path: '/private/account/10/address/add',
            apiResponse: [
                { added: 'accountaddress', id: 4, data: { id: 4, uuid: 'address-uuid' } },
            ],
            expected: { added: 'accountaddress', id: 4, data: { id: 4, uuid: 'address-uuid' } },
            body: { accountaddress: [addressRequest] },
        },
        {
            call: () =>
                account.updateCustomerAddress('10', '5', {
                    ...addressRequest,
                    update_active_order: true,
                }),
            method: 'PUT',
            path: 'private/account/10/address/update/5',
            apiResponse: { data: [{ updated: 'accountaddress', id: '5' }] },
            expected: { updated: 'accountaddress', id: 5 },
            body: { accountaddress: [{ ...addressRequest, update_active_order: true }] },
        },
    ];

    for (const { call, method, path, body, apiResponse, expected } of cases) {
        await withFetchResponse(apiResponse, async (calls) => {
            assert.deepEqual(await call(), expected, path);
            assert.equal(calls.length, 1);
            assert.equal(
                calls[0].url,
                `https://external.futureticketing.ie/v1/${path.replace(/^\//, '')}`,
            );
            assert.equal(calls[0].options.method, method, path);
            assert.equal(
                calls[0].options.body,
                body === undefined ? undefined : JSON.stringify(body),
            );
        });
    }
});

test('Account address listing normalises current_page to currentpage', async () => {
    const account = createPrivateAccount();

    await withFetchResponse(
        { current_page: 1, limit: 10, total: 1, data: [accountAddress] },
        async () => {
            assert.deepEqual(await account.listCustomerAddresses('10'), {
                currentpage: 1,
                limit: 10,
                total: 1,
                data: [accountAddress],
            });
        },
    );
});

test('getCustomerAddress throws when the API returns no address', async () => {
    const account = createPrivateAccount();

    await withFetchResponse({ data: [] }, async () => {
        await assert.rejects(account.getCustomerAddress('10', '5'), {
            message: 'Future Ticketing API returned no result',
        });
    });
});

test('Account single-result methods also accept an unwrapped object', async () => {
    const account = createPrivateAccount();

    await withFetchResponse({ data: { updated: 'account', id: 101 } }, async () => {
        assert.deepEqual(await account.updateCustomerAccount('101', { email: 'a@b.test' }), {
            updated: 'account',
            id: 101,
        });
    });
});

test('AccountPublic methods send expected requests and add the client UUID', async () => {
    const cases = [
        {
            methodName: 'loginCustomer',
            input: { username: 'person@example.test', password: 'password' },
            method: 'POST',
            path: '/public/login/customer',
            response: {
                token: 'example-token',
                expire: '2023-02-12T15:19:21+00:00',
                account_id: 123,
            },
        },
        {
            methodName: 'registerCustomer',
            input: {
                email: 'person@example.test',
                password: 'password',
                first_name: 'Taylor',
                last_name: 'Example',
                mobile: '123456789',
            },
            method: 'POST',
            path: '/public/login/customer/create',
            response: {
                created: true,
                account_uuid: '253a643e-3706-489c-814a-94e754fe8806',
            },
        },
        {
            methodName: 'forgottenPassword',
            input: {
                username: 'person@example.test',
                url: 'https://urltoredirectuser.com',
            },
            method: 'POST',
            path: '/public/login/customer/forgotpass',
            response: { sent: true },
        },
        {
            methodName: 'resetPassword',
            input: {
                password_reset: 'reset-token',
                password: 'new-password',
                confirm_password: 'new-password',
            },
            method: 'POST',
            path: '/public/login/customer/resetpass',
            response: { reset: true },
        },
    ];

    for (const { methodName, input, method, path, response } of cases) {
        const client = new AccountPublic();
        const expectedBody = { ...input, client_uuid: 'client-uuid' };

        await withFetchResponse(response, async (calls) => {
            assert.deepEqual(await client[methodName](input), response);
            assert.equal(calls.length, 1);
            assert.equal(calls[0].url, `https://external.futureticketing.ie/v1/${path.slice(1)}`);
            assert.equal(calls[0].options.method, method);
            assert.equal(calls[0].options.body, JSON.stringify(expectedBody));
        });
    }
});

test('AccountPublic preserves a caller-provided client UUID', async () => {
    const client = new AccountPublic();
    const input = {
        username: 'person@example.test',
        password: 'password',
        client_uuid: 'custom-client-uuid',
    };

    await withFetchResponse(
        {
            token: 'example-token',
            expire: '2023-02-12T15:19:21+00:00',
            account_id: 123,
        },
        async (calls) => {
            await client.loginCustomer(input);
            assert.equal(calls[0].options.body, JSON.stringify(input));
        },
    );
});

test('Account methods reject non-numeric IDs without calling the API', async () => {
    const account = createPrivateAccount();

    await withFetchResponse({ data: {} }, async (calls) => {
        await assert.rejects(account.getCustomerAddress('10', '..'), /Invalid addressId/);
        await assert.rejects(account.getCustomerAddress('../x', '5'), /Invalid accountId/);
        await assert.rejects(account.updateCustomerAccount('1?admin=1', {}), /Invalid customerId/);
        await assert.rejects(account.listCustomerAddresses('10', 0.5), /Invalid page/);
        assert.equal(calls.length, 0);
    });
});

test('AccountPublic methods do not modify the caller request object', async () => {
    const client = new AccountPublic();
    const methods = ['loginCustomer', 'registerCustomer', 'forgottenPassword', 'resetPassword'];

    for (const methodName of methods) {
        const input = { username: 'person@example.test' };

        await withFetchResponse({ ok: true }, async (calls) => {
            await client[methodName](input);
            assert.deepEqual(input, { username: 'person@example.test' }, methodName);
            assert.equal(JSON.parse(calls[0].options.body).client_uuid, 'client-uuid');
        });
    }
});

// --- Customer account endpoints ---------------------------------------------------------------

process.env.FUTURE_TICKETING_TIMEZONE = 'UTC';
const BASE = 'https://external.futureticketing.ie/v1/';

const apiCustomer = {
    id: '1',
    uuid: 'customer-uuid',
    email: 'joe@example.test',
    password: '$2y$10$hash',
    title: 'Mr',
    first_name: 'Joe',
    second_name: 'Bloggs',
    more_info: 1,
    added: '2020-01-01 15:00:00',
    archived: 0,
};

const accountPage = { data: [apiCustomer], currentpage: 1, limit: '20', total: '1' };

const sent = (call) => ({
    url: call.url,
    method: call.options.method,
    body: call.options.body === undefined ? undefined : JSON.parse(call.options.body),
});

test('listCustomerAccounts and searchCustomerAccounts page through accounts without passwords', async () => {
    const account = createPrivateAccount();

    await withFetchResponse(accountPage, async (calls) => {
        const listed = await account.listCustomerAccounts();
        const searched = await account.searchCustomerAccounts(
            { email: 'joe@example.test', start_date: new Date(Date.UTC(2026, 0, 2, 10)) },
            2,
            50,
            'email',
        );

        assert.deepEqual(sent(calls[0]), {
            url: `${BASE}private/account/1/20/id`,
            method: 'GET',
            body: undefined,
        });
        assert.deepEqual(sent(calls[1]), {
            url: `${BASE}private/account/2/50/email`,
            method: 'POST',
            body: { email: 'joe@example.test', start_date: '2026-01-02' },
        });

        for (const result of [listed, searched]) {
            assert.equal(result.total, 1);
            assert.equal(result.data[0].id, 1);
            assert.equal('password' in result.data[0], false);
            assert.ok(result.data[0].added instanceof Date);
            assert.equal(result.data[0].more_info, true);
        }
    });
});

test('getCustomerAccount returns one account without its password', async () => {
    await withFetchResponse({ data: [apiCustomer] }, async (calls) => {
        const customer = await createPrivateAccount().getCustomerAccount(1);
        assert.deepEqual(sent(calls[0]), {
            url: `${BASE}private/account/get/1`,
            method: 'GET',
            body: undefined,
        });
        assert.equal(customer.email, 'joe@example.test');
        assert.equal('password' in customer, false);
    });

    await withFetchResponse({ data: [] }, async () => {
        await assert.rejects(createPrivateAccount().getCustomerAccount(1), {
            message: 'Future Ticketing API returned no result',
        });
    });
});

test('addCustomerAccount wraps the account and returns the added account', async () => {
    await withFetchResponse(
        [
            {
                added: 'account',
                email: 'jimmy@example.test',
                id: 9,
                data: {
                    id: 9,
                    uuid: 'new-uuid',
                    added: '2026-07-10 16:15:29',
                    address: [],
                    company: 'added',
                    category: [],
                },
            },
        ],
        async (calls) => {
            const result = await createPrivateAccount().addCustomerAccount({
                email: 'jimmy@example.test',
                title: 'Mr',
                first_name: 'Jimmy',
                second_name: 'Magee',
                dob: new Date(Date.UTC(1985, 2, 14)),
            });

            assert.deepEqual(sent(calls[0]), {
                url: `${BASE}private/account/add`,
                method: 'POST',
                body: {
                    account: [
                        {
                            email: 'jimmy@example.test',
                            title: 'Mr',
                            first_name: 'Jimmy',
                            second_name: 'Magee',
                            dob: '1985-03-14',
                        },
                    ],
                },
            });
            assert.equal(result.id, 9);
            assert.equal(result.data.uuid, 'new-uuid');
            assert.ok(result.data.added instanceof Date);
        },
    );
});

test('updateCustomerCategories sends the categories and overwrite flag', async () => {
    await withFetchResponse([{ updated: 'accountcategory', id: '3' }], async (calls) => {
        const result = await createPrivateAccount().updateCustomerCategories(
            '10',
            [{ category_id: 3, added: new Date(Date.UTC(2022, 4, 13, 12, 16)) }],
            true,
        );

        assert.deepEqual(sent(calls[0]), {
            url: `${BASE}private/account/10/category/update`,
            method: 'POST',
            body: {
                accountcategory: [{ category_id: 3, added: '2022-05-13 12:16' }],
                overwrite: true,
            },
        });
        assert.deepEqual(result, [{ updated: 'accountcategory', id: 3 }]);
    });
});

test('listActiveTickets keeps transfer next to data and converts the tickets', async () => {
    await withFetchResponse(
        {
            transfer: true,
            data: {
                active: [
                    {
                        order_id: '501',
                        ticket_id: '9001',
                        barcode: '0012345678905',
                        allow_ios: false,
                    },
                ],
            },
        },
        async (calls) => {
            const result = await createPrivateAccount().listActiveTickets({
                account_uuid: 'customer-uuid',
                expand: ['pending_transfer'],
            });

            assert.deepEqual(sent(calls[0]), {
                url: `${BASE}private/account/activeticket`,
                method: 'POST',
                body: { account_uuid: 'customer-uuid', expand: ['pending_transfer'] },
            });
            assert.equal(result.transfer, true);
            assert.equal(result.data.active[0].order_id, 501);
            assert.equal(result.data.active[0].barcode, '0012345678905');
        },
    );
});

test('checkTicketTransfer keeps transfer next to data', async () => {
    await withFetchResponse(
        {
            transfer: true,
            data: {
                transfer_uuid: 't-uuid',
                transfer_started: '2026-05-25 09:28:00',
                scans_available: '0',
            },
        },
        async (calls) => {
            const result = await createPrivateAccount().checkTicketTransfer({
                account_uuid: 'customer-uuid',
                ticket_id: 9001,
            });

            assert.deepEqual(sent(calls[0]), {
                url: `${BASE}private/transfer/checkticket`,
                method: 'POST',
                body: { account_uuid: 'customer-uuid', ticket_id: 9001 },
            });
            assert.equal(result.transfer, true);
            assert.equal(result.data.transfer_uuid, 't-uuid');
            assert.equal(result.data.scans_available, 0);
        },
    );
});

test('listRewards pages through FT Rewards transactions', async () => {
    await withFetchResponse(
        {
            data: [
                {
                    id: '1',
                    points: '2.00',
                    value: '0.50',
                    added_datetime: '2026-01-08 14:44',
                    expiry_date: 'None',
                },
            ],
            currentpage: 1,
            limit: 10,
            page_count: 1,
            total: '1',
            query: { updated_since: '2026-01-01' },
            balance: '2.00',
        },
        async (calls) => {
            const result = await createPrivateAccount().listRewards(
                123,
                { updated_since: new Date(Date.UTC(2026, 0, 1)), expand: ['balance'] },
                1,
                10,
                'desc',
            );

            assert.deepEqual(sent(calls[0]), {
                url: `${BASE}private/account/123/rewards/1/10/desc`,
                method: 'POST',
                body: { updated_since: '2026-01-01', expand: ['balance'] },
            });
            assert.equal(result.total, 1);
            assert.equal(result.balance, 2);
            assert.equal(result.data[0].value.format(), '£0.50');
            assert.equal('query' in result, false);
        },
    );
});

test('checkAccountStatus and anonymiseCustomer return the result without the query echo', async () => {
    const account = createPrivateAccount();

    await withFetchResponse(
        {
            status: 'banned',
            expiry: '2027-01-01',
            note: 'Abuse',
            query: { email: 'joe@example.test' },
        },
        async (calls) => {
            assert.deepEqual(await account.checkAccountStatus({ email: 'joe@example.test' }), {
                status: 'banned',
                expiry: '2027-01-01',
                note: 'Abuse',
            });
            assert.deepEqual(sent(calls[0]), {
                url: `${BASE}private/account/accountstatus`,
                method: 'POST',
                body: { email: 'joe@example.test' },
            });
        },
    );

    await withFetchResponse(
        {
            order_anonymised: '2',
            account_address_anonymised: 1,
            account_anonymised: 'Anonymised',
            query: { account_id: 36 },
        },
        async (calls) => {
            assert.deepEqual(await account.anonymiseCustomer({ account_id: 36 }), {
                order_anonymised: 2,
                account_address_anonymised: 1,
                account_anonymised: 'Anonymised',
            });
            assert.deepEqual(sent(calls[0]), {
                url: `${BASE}private/account/anonymise`,
                method: 'POST',
                body: { account_id: 36 },
            });
        },
    );
});

test('the customer account methods reject invalid path values before calling the API', async () => {
    const account = createPrivateAccount();

    await withFetchResponse({}, async (calls) => {
        await assert.rejects(account.listCustomerAccounts(0.5), /Invalid page/);
        await assert.rejects(account.searchCustomerAccounts({}, 1, 20, '..'), /Invalid order/);
        await assert.rejects(account.getCustomerAccount('../1'), /Invalid accountId/);
        await assert.rejects(account.updateCustomerCategories('x', []), /Invalid customerId/);
        await assert.rejects(account.listRewards('1?x'), /Invalid accountId/);
        assert.equal(calls.length, 0);
    });
});
