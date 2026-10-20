import assert from 'node:assert/strict';
import test from 'node:test';
import { Account } from '../dist/Account/Account.js';
import { AccountPublic } from '../dist/Account/AccountPublic.js';

process.env.FUTURE_TICKETING_BASE_URL = 'https://api.example.test';
process.env.FUTURE_TICKETING_VERSION = 'v1';
process.env.FUTURE_TICKETING_CLIENT_UUID = 'client-uuid';

const accountAddress = {
    id: 5,
    account_id: 10,
    uuid: 'address-uuid',
    address1: '1 Main Street',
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
        return { json: async () => responseJson };
    };

    try {
        return await run(calls);
    } finally {
        globalThis.fetch = originalFetch;
    }
}

function createPrivateAccount() {
    const account = new Account();
    account.generateAuthHeaders = () => {};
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
        },
        {
            call: () => account.getCustomerAddress('account-1', 'address-1'),
            method: 'get',
            path: 'private/account/account-1/address/get/address-1',
        },
        {
            call: () => account.addCustomerAddress('account-1', accountAddress),
            method: 'put',
            path: '/private/account/account-1/address/add',
            body: { accountaddress: [accountAddress] },
        },
        {
            call: () => account.updateCustomerAddress('account-1', 'address-1'),
            method: 'get',
            path: 'private/account/account-1/address/update/address-1',
        },
    ];

    for (const { call, method, path, body } of cases) {
        const responseData = { success: true };
        await withFetchResponse({ ok: false, data: responseData }, async (calls) => {
            assert.deepEqual(await call(), responseData);
            assert.equal(calls.length, 1);
            assert.equal(calls[0].url, `https://api.example.test/v1/${path.replace(/^\//, '')}`);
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
        ok: false,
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
        },
        {
            methodName: 'forgottenPassword',
            input: { username: 'person@example.test', url: 'https://example.test/reset' },
            method: 'post',
            path: '/public/login/customer/forgotpass',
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
        },
    ];

    for (const { methodName, input, method, path } of cases) {
        const client = new AccountPublic();
        const expectedBody = { ...input, client_uuid: 'client-uuid' };
        const responseData = { ok: false, data: { success: true } };

        await withFetchResponse(responseData, async (calls) => {
            assert.deepEqual(await client[methodName](input), responseData);
            assert.equal(calls.length, 1);
            assert.equal(calls[0].url, `https://api.example.test/v1/${path.slice(1)}`);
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

    await withFetchResponse({ ok: false, data: { success: true } }, async (calls) => {
        await client.loginCustomer(input);
        assert.equal(calls[0].options.body, JSON.stringify(input));
    });
});
