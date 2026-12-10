import { PrivateClient } from '../Client/index.js';
import { numericPathSegment, pathSegment, toPreviousOrder } from '../Functions.js';
import { PaginatedResponse } from '../Response/PaginatedResponse.js';
import { PreviousOrder } from '../Response/Types/Orders.js';
import { ApiPreviousOrder } from '../Types/Orders.js';

/**
 * The "Order Renewals" endpoints, used with the Future Ticketing embed code to let customers
 * renew season / membership tickets
 * @see https://external.futureticketing.ie/v1/#private-resources-order-renewals
 */
export class OrderRenewals extends PrivateClient {
    /**
     * Previous orders for an email address. `order` is the field to sort by.
     * @see https://external.futureticketing.ie/v1/#private-resources-order-renewals-previous-get
     */
    previous = async (
        email: string,
        page: number = 1,
        limit: number = 20,
        order: string = 'id',
    ): Promise<PaginatedResponse<PreviousOrder>> =>
        this.previousOrders(['previous', pathSegment(email, 'email')], page, limit, order);

    /**
     * Previous orders for an email address that include an event
     * @see https://external.futureticketing.ie/v1/#private-resources-order-renewals-previous-by-event-get
     */
    previousByEvent = async (
        email: string,
        eventId: number | string,
        page: number = 1,
        limit: number = 20,
        order: string = 'id',
    ): Promise<PaginatedResponse<PreviousOrder>> =>
        this.previousOrders(
            ['previousevent', pathSegment(email, 'email'), numericPathSegment(eventId, 'eventId')],
            page,
            limit,
            order,
        );

    /**
     * The key the embed code needs to let this customer renew
     * @see https://external.futureticketing.ie/v1/#private-resources-order-renewals-renew-get
     */
    renewKey = async (email: string): Promise<string> => {
        const path = `private/order/renew/${pathSegment(email, 'email')}`;
        await this.generateAuthHeaders();
        return await this.makeRequest<string>('get', path);
    };

    /**
     * The key the embed code needs to let this customer renew for an event. `forceCheckout`
     * makes the embed code open straight on the checkout, without changes to the order.
     * @see https://external.futureticketing.ie/v1/#private-resources-order-renewals-renew-by-event-get
     */
    renewKeyByEvent = async (
        email: string,
        eventId: number | string,
        forceCheckout: boolean = false,
    ): Promise<string> => {
        const path = [
            'private/order/renewevent',
            pathSegment(email, 'email'),
            numericPathSegment(eventId, 'eventId'),
            ...(forceCheckout ? ['1'] : []),
        ].join('/');
        await this.generateAuthHeaders();
        return await this.makeRequest<string>('get', path);
    };

    private async previousOrders(
        segments: string[],
        page: number,
        limit: number,
        order: string,
    ): Promise<PaginatedResponse<PreviousOrder>> {
        const timeZone = this.getTimeZone();
        const money = this.getMoneyFormat();
        const path = [
            'private/order',
            ...segments,
            numericPathSegment(page, 'page'),
            numericPathSegment(limit, 'limit'),
            pathSegment(order, 'order'),
        ].join('/');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<PaginatedResponse<ApiPreviousOrder>>('get', path);

        return {
            ...response,
            data: response.data.map((order) => toPreviousOrder(order, timeZone, money)),
        };
    }
}
