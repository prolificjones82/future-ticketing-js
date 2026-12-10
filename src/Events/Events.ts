import { PrivateClient } from '../Client/index.js';
import { PaginatedResponse } from '../Response/PaginatedResponse.js';
import { EventResponse, SingleEventResponse } from '../Response/Types/Events.js';
import { ApiEventResponse, ApiSingleEventResponse } from '../Types/Events.js';
import { OrderEvent } from '../Types/Ordering.js';
import { Money } from '../Types/Money.js';
import { toEventResponse, toEventSearchBody } from '../Functions.js';
import { EventSearchParams } from '../Request/Events.js';

export class Events extends PrivateClient {
    listEvents = async (
        data?: EventSearchParams,
        page: number = 1,
        limit: number = 20,
        order: OrderEvent = 'start_date',
    ): Promise<PaginatedResponse<EventResponse>> => {
        await this.generateAuthHeaders();
        const response = await this.makeRequest<PaginatedResponse<ApiEventResponse>>(
            'post',
            `/private/event/${page}/${limit}/${String(order)}`,
            data ? toEventSearchBody(data) : null,
        );

        return {
            ...response,
            data: response.data.map(toEventResponse),
        };
    };

    getEvent = async (eventId: string): Promise<SingleEventResponse> => {
        await this.generateAuthHeaders();
        const response = await this.makeRequest<ApiSingleEventResponse>(
            'get',
            `/private/event/get/${eventId}`,
        );

        return {
            ...response,
            event: response.event.map((event) => ({
                ...event,
                discount: new Money(event.discount),
            })),
        };
    };
}
