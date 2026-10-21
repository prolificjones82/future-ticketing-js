import { PrivateClient } from '../Client';
import { PaginatedResponse } from '../Response/PaginatedResponse';
import { EventResponse, SingleEventResponse } from '../Response/Types/Events';
import { ApiEventResponse, ApiSingleEventResponse } from '../Types/Events';
import { OrderEvent } from '../Types/Ordering';
import { Money } from '../Types/Money';
import { toEventResponse, toEventSearchBody } from '../Functions';
import { EventSearchParams } from '../Request/Events';

export class Events extends PrivateClient {
    listEvents = async (
        data?: EventSearchParams,
        page: number = 1,
        limit: number = 20,
        order: OrderEvent = 'start_date',
    ): Promise<PaginatedResponse<EventResponse>> => {
        this.generateAuthHeaders();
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
        this.generateAuthHeaders();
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
