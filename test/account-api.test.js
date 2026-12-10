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
            method: 'post',
            path: '/private/account/customer/changepass',
            response: { reset: true },
            body: {
                account_uuid: 'account-uuid',
                new_password: 'new-password',
                confirm_password: 'new-password',
            },
        },
        {
            call: () =>
                account.updateCustomerAccount('customer-1', {
                    email: 'person@example.test',
                    firstName: 'Taylor',
                    lastName: 'Example',
                    mobile: '123456789',
                }),
            method: 'put',
            path: '/private/account/update/customer-1',
            response: { updated: 'customer', id: 1 },
            body: {
                email: 'person@example.test',
                firstName: 'Taylor',
                lastName: 'Example',
                mobile: '123456789',
            },
        },
        {
            call: () => account.listCustomerAddresses('account-1', 2, 15, 'desc'),
            method: 'get',
            path: '/private/account/account-1/address/2/15/desc',
            response: {
                data: [accountAddress],
                currentpage: 2,
                limit: 15,
                total: 1,
            },
        },
        {
            call: () => account.getCustomerAddress('account-1', 'address-1'),
            method: 'get',
            path: 'private/account/account-1/address/get/address-1',
            response: { data: [accountAddress] },
        },
        {
            call: () => account.addCustomerAddress('account-1', accountAddress),
            method: 'put',
            path: '/private/account/account-1/address/add',
            response: { added: 'address', id: 5, data: accountAddress },
            body: { accountaddress: [accountAddress] },
        },
        {
            call: () => account.updateCustomerAddress('account-1', 'address-1', accountAddress),
            method: 'put',
            path: 'private/account/account-1/address/update/address-1',
            response: { updated: 'address', id: 5 },
            body: accountAddress,
        },
    ];

    for (const { call, method, path, body, response } of cases) {
        await withFetchResponse({ data: response }, async (calls) => {
            assert.deepEqual(await call(), response);
            assert.equal(calls.length, 1);
            assert.equal(
                calls[0].url,
                `https://external.futureticketing.ie/v1/${path.replace(/^\//, '')}`,
            );
            assert.equal(calls[0].options.method, method);
            assert.equal(
                calls[0].options.body,
                body === undefined ? undefined : JSON.stringify(body),
            );
        });
    }
});

test('Account address listing preserves paginated response metadata', async () => {
    const account = createPrivateAccount();
    const paginatedResponse = {
        data: [accountAddress],
        currentpage: 1,
        limit: 20,
        total: 1,
    };

    await withFetchResponse(paginatedResponse, async () => {
        assert.deepEqual(await account.listCustomerAddresses('account-1'), paginatedResponse);
    });
});

test('AccountPublic methods send expected requests and add the client UUID', async () => {
    const cases = [
        {
            methodName: 'loginCustomer',
            input: { username: 'person@example.test', password: 'password' },
            method: 'post',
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
            method: 'post',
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
            method: 'post',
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
            method: 'post',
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
