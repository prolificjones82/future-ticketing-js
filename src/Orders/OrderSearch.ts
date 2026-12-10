import { PrivateClient } from '../Client/index.js';
import { FT_DATE_FORMAT } from '../Constants.js';
import {
    firstResult,
    formatDate,
    numericPathSegment,
    pathSegment,
    toOrderResponse,
    toOrderSearchBody,
    toOrderSummary,
} from '../Functions.js';
import { OrderSearchParams, OrderSummaryParams } from '../Request/Orders.js';
import { PaginatedResponse } from '../Response/PaginatedResponse.js';
import { OrderResponse, OrderSummary } from '../Response/Types/Orders.js';
import { OrderDirection } from '../Types/Ordering.js';
import { ApiOrderResponse, ApiOrderSummary } from '../Types/Orders.js';

/**
 * The "Order Search" endpoints
 * @see https://external.futureticketing.ie/v1/#private-resources-order-search
 */
export class OrderSearch extends PrivateClient {
    /**
     * Search orders. `order` is the field to sort by; `dir` the direction. Send `after_id` in
     * `params` to page through large result sets.
     * @see https://external.futureticketing.ie/v1/#private-resources-order-search-search-post
     * @see https://external.futureticketing.ie/v1/#private-resources-order-search-paging-by-order-id
     */
    search = async (
        params: OrderSearchParams = {},
        page: number = 1,
        limit: number = 20,
        order: string = 'id',
        dir?: OrderDirection,
    ): Promise<PaginatedResponse<OrderResponse>> => {
        const timeZone = this.getTimeZone();
        this.getMoneyFormat(); // reject an invalid currency or locale before the request
        const path = [
            'private/order/search',
            numericPathSegment(page, 'page'),
            numericPathSegment(limit, 'limit'),
            pathSegment(order, 'order'),
            ...(dir === undefined ? [] : [pathSegment(dir, 'dir')]),
        ].join('/');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<PaginatedResponse<ApiOrderResponse>>(
            'post',
            path,
            toOrderSearchBody(params, timeZone),
        );

        return this.toOrderPage(response, timeZone);
    };

    /**
     * @throws Error when the API returns no order
     * @see https://external.futureticketing.ie/v1/#private-resources-order-search-searchid-get
     */
    byId = async (orderId: number | string): Promise<OrderResponse> => {
        const timeZone = this.getTimeZone();
        const money = this.getMoneyFormat();
        const id = numericPathSegment(orderId, 'orderId');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<
            PaginatedResponse<ApiOrderResponse> | ApiOrderResponse[]
        >('get', `private/order/search/id/${id}`);

        return toOrderResponse(
            firstResult(Array.isArray(response) ? response : response.data),
            timeZone,
            money,
        );
    };

    /**
     * @see https://external.futureticketing.ie/v1/#private-resources-order-search-searchemail-get
     */
    byEmail = async (email: string): Promise<PaginatedResponse<OrderResponse>> =>
        this.searchPath(`email/${pathSegment(email, 'email')}`);

    /**
     * @see https://external.futureticketing.ie/v1/#private-resources-order-search-searchevent-get
     */
    byEvent = async (eventId: number | string): Promise<PaginatedResponse<OrderResponse>> =>
        this.searchPath(`event/${numericPathSegment(eventId, 'eventId')}`);

    /**
     * @see https://external.futureticketing.ie/v1/#private-resources-order-search-searchproduct-get
     */
    byProduct = async (productId: number | string): Promise<PaginatedResponse<OrderResponse>> =>
        this.searchPath(`product/${numericPathSegment(productId, 'productId')}`);

    /**
     * Orders between two dates, sent as `Y-m-d` in the configured time zone
     * @see https://external.futureticketing.ie/v1/#private-resources-order-search-searchdate-get
     */
    byDate = async (start: Date, end: Date): Promise<PaginatedResponse<OrderResponse>> => {
        const timeZone = this.getTimeZone();
        return this.searchPath(
            `date/${formatDate(start, FT_DATE_FORMAT, timeZone)}/${formatDate(end, FT_DATE_FORMAT, timeZone)}`,
        );
    };

    /**
     * @see https://external.futureticketing.ie/v1/#private-resources-order-search-searchsummary-post
     */
    summary = async (params: OrderSummaryParams): Promise<PaginatedResponse<OrderSummary>> => {
        const timeZone = this.getTimeZone();
        const money = this.getMoneyFormat();
        await this.generateAuthHeaders();
        const response = await this.makeRequest<PaginatedResponse<ApiOrderSummary>>(
            'post',
            'private/order/search/summary',
            params,
        );

        return {
            ...response,
            data: response.data.map((summary) => toOrderSummary(summary, timeZone, money)),
        };
    };

    /** GET `private/order/search/{path}` and convert the orders */
    private async searchPath(path: string): Promise<PaginatedResponse<OrderResponse>> {
        const timeZone = this.getTimeZone();
        this.getMoneyFormat(); // reject an invalid currency or locale before the request
        await this.generateAuthHeaders();
        const response = await this.makeRequest<PaginatedResponse<ApiOrderResponse>>(
            'get',
            `private/order/search/${path}`,
        );

        return this.toOrderPage(response, timeZone);
    }

    private toOrderPage(
        response: PaginatedResponse<ApiOrderResponse>,
        timeZone: string,
    ): PaginatedResponse<OrderResponse> {
        const money = this.getMoneyFormat();
        return {
            ...response,
            data: response.data.map((order) => toOrderResponse(order, timeZone, money)),
        };
    }
}
