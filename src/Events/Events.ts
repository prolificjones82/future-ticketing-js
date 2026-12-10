import { PrivateClient } from '../Client/index.js';
import { PaginatedResponse } from '../Response/PaginatedResponse.js';
import { EventResponse, SingleEventResponse } from '../Response/Types/Events.js';
import { ApiEventResponse, ApiSingleEventResponse } from '../Types/Events.js';
import { OrderEvent } from '../Types/Ordering.js';
import { toEventResponse, toEventSearchBody, toSingleEventResponse } from '../Functions.js';
import { EventSearchParams } from '../Request/Events.js';

export class Events extends PrivateClient {
    listEvents = async (
        data?: EventSearchParams,
        page: number = 1,
        limit: number = 20,
        order: OrderEvent = 'start_date',
    ): Promise<PaginatedResponse<EventResponse>> => {
        const timeZone = this.getTimeZone();
        await this.generateAuthHeaders();
        const response = await this.makeRequest<PaginatedResponse<ApiEventResponse>>(
            'post',
            `/private/event/${page}/${limit}/${String(order)}`,
            data ? toEventSearchBody(data, timeZone) : null,
        );

        return {
            ...response,
            data: response.data.map((event) => toEventResponse(event, timeZone)),
        };
    };

    getEvent = async (eventId: string): Promise<SingleEventResponse> => {
        const timeZone = this.getTimeZone();
        await this.generateAuthHeaders();
        const response = await this.makeRequest<ApiSingleEventResponse>(
            'get',
            `/private/event/get/${eventId}`,
        );

        return toSingleEventResponse(response, timeZone);
    };
}
