import assert from 'node:assert/strict';
import test from 'node:test';
import {
    toAddOrderBody,
    toAddOrderResponse,
    toHandlingFeeResponse,
    toOrderResponse,
    toOrderSearchBody,
    toOrderSummary,
    toPaymentStatusResponse,
    toPreviousOrder,
} from '../dist/Functions.js';
import { Money } from '../dist/Types/Money.js';

const GBP = { currency: 'GBP', locale: 'en-GB' };
const iso = (date) => date?.toISOString() ?? null;

// From the API docs' Order Search sample
const apiOrder = {
    id: '1',
    account_uuid: 'ca79e673-52cd-4cb9-ab87-2fd145836c22',
    status: 'Email Sent',
    order_date: '2018-03-05 13:23:15',
    email: 'joebloggs@futureticketing.ie',
    order_amount: '55.50',
    title: 'Mr',
    first_name: 'Joe',
    second_name: 'Bloggs',
    county: 'Dublin',
    country: 'Ireland',
    payment_type: 'Credit Card',
    terms_accepted: '1',
    more_info: '1',
    more_info2: '0',
    comment: 'Order made successfully and email sent',
    detail: [
        {
            id: '223',
            parent_id: null,
            product_type: '1',
            event_id: '1',
            event: 'Test Event',
            event_date: '2018-04-25 00:00:00',
            product_id: '1',
            product: 'Test Product',
            quantity: '1',
            product_price: '5.50',
            product_vat: '0.00',
            redeemed: 0,
            suggested: 0,
            send_eticket: '1',
            barcode: [
                {
                    id: '234561',
                    uuid: null,
                    barcode_ean13: '3467234571403',
                    barcode_external: null,
                    scan_datetime: '2018-04-25 19:30:00',
                    scan_detail: null,
                    scanner_no: null,
                    allow_entry: '1',
                    ticket_valid: '1',
                    scans_available: '1',
                    ticket_cancelled: '0',
                    account_transferred: null,
                    seat: 'Block A Row B Seat 2',
                },
            ],
        },
    ],
    extra_field: [
        {
            order_detail_id: '223',
            barcode: '3467234571403',
            barcode_external: '',
            extra_field_id: '1',
            extra_field_name: 'Date of Birth',
            value: '10/06/1982',
        },
    ],
};

test('toOrderResponse converts money, dates, numbers and flags', () => {
    const order = toOrderResponse(apiOrder, 'Europe/Dublin', GBP);

    assert.equal(order.id, 1);
    assert.equal(order.status, 'Email Sent');
    // Irish summer / winter time
    assert.equal(iso(order.order_date), '2018-03-05T13:23:15.000Z');
    assert.ok(order.order_amount instanceof Money);
    assert.equal(order.order_amount.format(), '£55.50');
    assert.equal(order.terms_accepted, true);
    assert.equal(order.more_info2, false);

    const [detail] = order.detail;
    assert.equal(detail.id, 223);
    assert.equal(detail.parent_id, null);
    assert.equal(detail.product_type, 1);
    assert.equal(detail.event_id, 1);
    assert.equal(iso(detail.event_date), '2018-04-24T23:00:00.000Z');
    assert.equal(detail.quantity, 1);
    assert.equal(detail.product_price.format(), '£5.50');
    assert.equal(detail.product_vat.format(), '£0.00');
    assert.equal(detail.send_eticket, true);

    const [barcode] = detail.barcode;
    assert.equal(barcode.id, 234561);
    assert.equal(barcode.barcode_ean13, '3467234571403', 'barcodes stay strings');
    assert.equal(iso(barcode.scan_datetime), '2018-04-25T18:30:00.000Z');
    assert.equal(barcode.allow_entry, true);
    assert.equal(barcode.ticket_cancelled, false);
    assert.equal(barcode.scans_available, 1);

    assert.equal(order.extra_field[0].order_detail_id, 223);
    assert.equal(order.extra_field[0].extra_field_id, 1);
    assert.equal(order.extra_field[0].value, '10/06/1982');
});

test('toOrderResponse handles a detail line without barcodes and missing extra fields', () => {
    const { extra_field, ...withoutExtra } = apiOrder;
    const order = toOrderResponse(
        { ...withoutExtra, detail: [{ ...apiOrder.detail[0], barcode: undefined }] },
        'UTC',
        GBP,
    );
    assert.equal(order.detail[0].barcode, undefined);
    assert.equal(order.extra_field, undefined);
});

// From the API docs' Order Renewals "Previous" sample
const apiPreviousOrder = {
    id: '54',
    account_uuid: 'ca79e673-52cd-4cb9-ab87-2fd145836c22',
    previous_id: null,
    user_order_uuid: null,
    user_id: '77',
    payment_id: '183721214124519',
    status_id: '7',
    order_amount: '8.00',
    order_date_time: '2016-12-14 12:45:18',
    order_email: 'test@email.com',
    first_name: 'Jim',
    country_id: '1',
    payment_method_id: '12',
    accept_terms: '1',
    accept_moreinfo: '0',
    accept_moreinfo2: '0',
    show_price: '1',
    currency: 'EUR',
    delivery_id: '2',
    site_id: null,
};

test("toPreviousOrder uses the order's own currency", () => {
    const order = toPreviousOrder(apiPreviousOrder, 'Europe/Dublin', GBP);

    assert.equal(order.id, 54);
    assert.equal(order.user_id, 77);
    assert.equal(order.status_id, 7);
    assert.equal(order.payment_id, '183721214124519', 'payment references stay strings');
    assert.equal(order.order_amount.format(), '€8.00');
    assert.equal(order.order_amount.locale, 'en-GB');
    assert.equal(iso(order.order_date_time), '2016-12-14T12:45:18.000Z');
    assert.equal(order.accept_terms, true);
    assert.equal(order.accept_moreinfo, false);
    assert.equal(order.show_price, true);
    assert.equal(order.site_id, null);
});

test('toPreviousOrder maps STG to GBP and falls back to the configured currency', () => {
    assert.equal(
        toPreviousOrder({ ...apiPreviousOrder, currency: 'STG' }, 'UTC', {
            currency: 'EUR',
            locale: 'en-GB',
        }).order_amount.currency,
        'GBP',
    );
    assert.equal(
        toPreviousOrder({ ...apiPreviousOrder, currency: '' }, 'UTC', {
            currency: 'EUR',
            locale: 'en-GB',
        }).order_amount.currency,
        'EUR',
    );
});

test('toAddOrderResponse converts the added order', () => {
    const result = toAddOrderResponse(
        {
            added: 'order',
            id: 21586,
            order_uuid: '6255c9e1-43ad-4445-9471-0561f067b5a6',
            order_detail: [
                {
                    event_id: 1956,
                    event_name: 'test event',
                    event_date: '2022-01-10 10:01:31',
                    product_name: 'Product1',
                    product_id: 1035,
                    ticket_quantity: '3',
                    ticket_price: '22.00',
                    ticket_vat: 0,
                    ticket_type: 0,
                    scan_amount: 0,
                    bundle: false,
                    order_detail_id: 40369,
                },
            ],
            ticket: [
                {
                    barcode_ean13: '4614161207701',
                    scans_available: '1',
                    event_id: 1956,
                    event_name: 'test event',
                    product_id: 1035,
                    product_name: 'Product1',
                    seat: 'H-1',
                },
            ],
            payment_provider_id: '310270115125433',
            download_link: '',
            seat_reservation_token: '0ca1d47a-8838-4883-a707-174d731cccd8',
        },
        'UTC',
        { currency: 'EUR', locale: 'en-GB' },
    );

    assert.equal(result.id, 21586);
    assert.equal(result.order_detail[0].ticket_quantity, 3);
    assert.equal(result.order_detail[0].ticket_price.format(), '€22.00');
    assert.equal(result.order_detail[0].ticket_vat.format(), '€0.00');
    assert.equal(iso(result.order_detail[0].event_date), '2022-01-10T10:01:31.000Z');
    assert.equal(result.ticket[0].scans_available, 1);
    assert.equal(result.ticket[0].barcode_ean13, '4614161207701');
    assert.equal(result.payment_provider_id, '310270115125433');
});

test('toPaymentStatusResponse converts the order id and tickets', () => {
    const result = toPaymentStatusResponse(
        {
            updated: 'order',
            id: '2930',
            ticket: [
                {
                    barcode_ean13: '1132023290003',
                    ticket_id: '15698',
                    event_id: '7',
                    event_name: 'Test',
                    product_id: '2',
                    product_name: 'seats',
                    product_price: '200.00',
                    send_eticket: '0',
                },
            ],
            PaymentIntentKey: 'pi_1',
            PaymentIntentAmount: 41000,
        },
        GBP,
    );

    assert.equal(result.id, 2930);
    assert.equal(result.ticket[0].ticket_id, 15698);
    assert.equal(result.ticket[0].event_id, 7);
    assert.equal(result.ticket[0].product_price.format(), '£200.00');
    assert.equal(result.ticket[0].send_eticket, false);
    assert.equal(result.PaymentIntentKey, 'pi_1');
    assert.equal(result.PaymentIntentAmount, 41000, 'payment intent amounts stay in minor units');
});

test('toHandlingFeeResponse converts the delivery charge to Money', () => {
    const result = toHandlingFeeResponse(
        {
            result: 'updated',
            data: { delivery_id: 6, quantity: 1 },
            delivery: {
                id: 6,
                type: 'product',
                amount: 1.5,
                vat: 0,
                qty: 1,
                full_amount: 1.5,
                eticket_send: false,
            },
        },
        GBP,
    );

    assert.equal(result.result, 'updated');
    assert.deepEqual(result.data, { delivery_id: 6, quantity: 1 });
    assert.equal(result.delivery.amount.format(), '£1.50');
    assert.equal(result.delivery.full_amount.format(), '£1.50');
    assert.equal(result.delivery.qty, 1);
});

test('toOrderSummary converts the summary', () => {
    const summary = toOrderSummary(
        {
            id: '12345',
            order_uuid: '3asdac7b',
            status: 'Email Sent',
            order_date: '2023-07-26 12:02:24',
            order_amount: '24.60',
            detail: [
                {
                    id: '7384',
                    event: 'Test Event',
                    event_date: '2023-07-31 00:00:00',
                    event_date_live: '2023-10-31 00:00:00',
                    quantity: 1,
                    barcode: [
                        { barcode_ean13: '7312674946004', seat: 'Stand 2-D-5', counter: '1 of 1' },
                    ],
                },
            ],
            ticket_count: '1',
        },
        'UTC',
        GBP,
    );

    assert.equal(summary.id, 12345);
    assert.equal(summary.order_amount.format(), '£24.60');
    assert.equal(iso(summary.order_date), '2023-07-26T12:02:24.000Z');
    assert.equal(summary.ticket_count, 1);
    assert.equal(summary.detail[0].id, 7384);
    assert.equal(iso(summary.detail[0].event_date_live), '2023-10-31T00:00:00.000Z');
    assert.equal(summary.detail[0].barcode[0].counter, '1 of 1');
});

test('toOrderSearchBody formats dates as Y-m-d in the time zone', () => {
    assert.deepEqual(
        toOrderSearchBody(
            {
                email: 'a@b.test',
                start_date: new Date(Date.UTC(2026, 9, 1, 23, 30)),
                end_date: new Date(Date.UTC(2026, 9, 5, 12)),
                updated_since: new Date(Date.UTC(2026, 0, 2, 23, 30)),
                order_status_id: [1, 4],
            },
            'Europe/Dublin',
        ),
        {
            email: 'a@b.test',
            start_date: '2026-10-02',
            end_date: '2026-10-05',
            updated_since: '2026-01-02',
            order_status_id: [1, 4],
        },
    );
});

test('toAddOrderBody formats order_date_time and leaves the rest', () => {
    const body = toAddOrderBody(
        {
            user_id: 0,
            status_id: 1,
            order_date_time: new Date(Date.UTC(2026, 6, 18, 12, 4)),
            currency: 'EUR',
            delivery_id: 1,
            site_id: 1,
            payment_method_id: 1,
            user_order_detail: [{ event_id: 1, product_id: 2, product_price: 5, quantity: 1 }],
        },
        'Europe/Dublin',
    );

    assert.equal(body.order_date_time, '2026-07-18 13:04');
    assert.equal(body.currency, 'EUR');
    assert.deepEqual(body.user_order_detail, [
        { event_id: 1, product_id: 2, product_price: 5, quantity: 1 },
    ]);
    assert.equal(
        'order_date_time' in toAddOrderBody({ status_id: 1 }, 'UTC'),
        false,
        'no order_date_time key when none is given',
    );
});
