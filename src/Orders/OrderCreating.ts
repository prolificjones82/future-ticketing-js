import { PrivateClient } from '../Client/index.js';
import {
    firstResult,
    numericPathSegment,
    pathSegment,
    toAddOrderBody,
    toAddOrderResponse,
    toHandlingFeeResponse,
    toPaymentStatusResponse,
    withNumericId,
} from '../Functions.js';
import {
    AddOrderRequest,
    CartItem,
    CartUpdateItem,
    HandlingFeeRequest,
    PaymentStatusRequest,
    UpdateOrderRequest,
} from '../Request/Orders.js';
import { UpdatedResponse } from '../Response/Types/Account.js';
import {
    AddOrderResponse,
    CartResponse,
    HandlingFeeResponse,
    PaymentStatusResponse,
} from '../Response/Types/Orders.js';
import { currencyFromApi, resolveMoneyFormat } from '../Types/Money.js';
import {
    ApiAddOrderResponse,
    ApiHandlingFeeResponse,
    ApiPaymentStatusResponse,
} from '../Types/Orders.js';

/** As sent by the API, before the ID is converted to a number */
type ApiUpdatedResponse = { updated: string; id: number | string };

/**
 * The "Order Creating" endpoints: adding and updating orders, carts and payment status
 * @see https://external.futureticketing.ie/v1/#private-resources-order-creating
 */
export class OrderCreating extends PrivateClient {
    /**
     * Add an order. Payment isn't taken here; see updatePaymentStatus.
     * @throws RangeError when `order.currency` isn't a valid currency code
     * @see https://external.futureticketing.ie/v1/#private-resources-order-creating-add-post
     */
    add = async (order: AddOrderRequest): Promise<AddOrderResponse> => {
        const timeZone = this.getTimeZone();
        const configured = this.getMoneyFormat();
        // The result's money is in the order's currency, which may differ from the configured one
        const money = resolveMoneyFormat({
            currency: currencyFromApi(order.currency, configured.currency),
            locale: configured.locale,
        });
        await this.generateAuthHeaders();
        const response = await this.makeRequest<ApiAddOrderResponse | ApiAddOrderResponse[]>(
            'post',
            'private/order/add',
            { order: [toAddOrderBody(order, timeZone)] },
        );

        return toAddOrderResponse(firstResult(response), timeZone, money);
    };

    /**
     * Update an order. Only the fields sent are changed.
     * @see https://external.futureticketing.ie/v1/#private-resources-order-creating-update-post
     */
    update = async (
        orderId: number | string,
        data: UpdateOrderRequest,
    ): Promise<UpdatedResponse> => {
        const timeZone = this.getTimeZone();
        const id = numericPathSegment(orderId, 'orderId');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<ApiUpdatedResponse | ApiUpdatedResponse[]>(
            'post',
            `private/order/update/${id}`,
            { order: [toAddOrderBody(data, timeZone)] },
        );

        return withNumericId(firstResult(response));
    };

    /**
     * Add products to an order's cart
     * @see https://external.futureticketing.ie/v1/#private-resources-order-creating-cart-add-post
     */
    addToCart = async (orderUuid: string, items: CartItem[]): Promise<CartResponse> =>
        this.cart('post', orderUuid, items);

    /**
     * Change the quantity of order detail lines in the cart
     * @see https://external.futureticketing.ie/v1/#private-resources-order-creating-cart-edit-patch
     */
    updateCart = async (orderUuid: string, items: CartUpdateItem[]): Promise<CartResponse> =>
        this.cart('patch', orderUuid, items);

    /**
     * Remove an order detail line from the cart
     * @see https://external.futureticketing.ie/v1/#private-resources-order-creating-cart-delete-delete
     */
    removeFromCart = async (orderUuid: string, orderDetailId: number): Promise<CartResponse> =>
        this.cart('delete', orderUuid, [{ id: orderDetailId }]);

    /**
     * Add or update an order level handling fee, calculated from the dashboard's charges
     * @see https://external.futureticketing.ie/v1/#private-resources-order-creating-update-handling-fee-post
     */
    updateHandlingFee = async (
        orderId: number | string,
        data: HandlingFeeRequest,
    ): Promise<HandlingFeeResponse> => {
        const money = this.getMoneyFormat();
        const id = numericPathSegment(orderId, 'orderId');
        await this.generateAuthHeaders();
        // The response has a `data` key alongside `result` and `delivery`, so keep it all
        const response = await this.makeRawRequest<ApiHandlingFeeResponse>(
            'post',
            `private/order/updatehandling/${id}`,
            data,
        );

        return toHandlingFeeResponse(response, money);
    };

    /**
     * Update an order's payment status (paid, cancelled, refunded, …). Send `paymentintent: '1'`
     * for a Stripe payment intent, which also returns FT Instalment plans when available.
     * @see https://external.futureticketing.ie/v1/#private-resources-order-creating-update-payment-status-post
     * @see https://external.futureticketing.ie/v1/#private-resources-order-creating-ft-instalments-post
     */
    updatePaymentStatus = async (
        orderId: number | string,
        data: PaymentStatusRequest,
    ): Promise<PaymentStatusResponse> => {
        const money = this.getMoneyFormat();
        const id = numericPathSegment(orderId, 'orderId');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<
            ApiPaymentStatusResponse | ApiPaymentStatusResponse[]
        >('post', `private/order/updatepaymentstatus/${id}`, { order: [data] });

        return toPaymentStatusResponse(firstResult(response), money);
    };

    private async cart(method: string, orderUuid: string, items: object[]): Promise<CartResponse> {
        const path = `private/order/cart/${pathSegment(orderUuid, 'orderUuid')}`;
        await this.generateAuthHeaders();
        return await this.makeRequest<CartResponse>(method, path, {
            order: { user_order_detail: items },
        });
    }
}
