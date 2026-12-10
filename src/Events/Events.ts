import { PrivateClient } from '../Client/index.js';
import { PaginatedResponse } from '../Response/PaginatedResponse.js';
import { EventResponse, SingleEventResponse } from '../Response/Types/Events.js';
import { ApiEventResponse, ApiSingleEventResponse } from '../Types/Events.js';
import { OrderEvent } from '../Types/Ordering.js';
import {
    numericPathSegment,
    pathSegment,
    toEventResponse,
    toEventSearchBody,
    toSingleEventResponse,
} from '../Functions.js';
import { EventSearchParams } from '../Request/Events.js';

export class Events extends PrivateClient {
    listEvents = async (
        data?: EventSearchParams,
        page: number = 1,
        limit: number = 20,
        order: OrderEvent = 'start_date',
    ): Promise<PaginatedResponse<EventResponse>> => {
        const timeZone = this.getTimeZone();
        const money = this.getMoneyFormat();
        const path = [
            'private/event',
            numericPathSegment(page, 'page'),
            numericPathSegment(limit, 'limit'),
            pathSegment(order, 'order'),
        ].join('/');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<PaginatedResponse<ApiEventResponse>>(
            'post',
            path,
            data ? toEventSearchBody(data, timeZone) : null,
        );

        return {
            ...response,
            data: response.data.map((event) => toEventResponse(event, timeZone, money)),
        };
    };

    /**
     * `GET /private/event/get/{id}` isn't in the API docs, but it exists and returns the same
     * `{ event, event_product, stile }` shape as the documented `/private/event/entry/{id}`
     */
    getEvent = async (eventId: string): Promise<SingleEventResponse> => {
        const timeZone = this.getTimeZone();
        const money = this.getMoneyFormat();
        const id = numericPathSegment(eventId, 'eventId');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<ApiSingleEventResponse>(
            'get',
            `/private/event/get/${id}`,
        );

        return toSingleEventResponse(response, timeZone, money);
    };
}
