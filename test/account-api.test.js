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
