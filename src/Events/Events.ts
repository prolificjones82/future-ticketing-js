import { PrivateClient } from '../Client/index.js';
import { PaginatedResponse } from '../Response/PaginatedResponse.js';
import {
    EventCategory,
    EventCategoryType,
    EventGroup,
    EventResponse,
    EventTicketEntryResponse,
    EventTransferSummary,
    SingleEventResponse,
} from '../Response/Types/Events.js';
import {
    ApiEventCategory,
    ApiEventCategoryType,
    ApiEventGroup,
    ApiEventResponse,
    ApiEventTicketEntryResponse,
    ApiEventTransferSummary,
    ApiSingleEventResponse,
} from '../Types/Events.js';
import { OrderEvent } from '../Types/Ordering.js';
import {
    numericPathSegment,
    pathSegment,
    toEventLookup,
    toEventResponse,
    toEventSearchBody,
    toEventTicketEntryResponse,
    toEventTransferSummary,
    toSingleEventResponse,
} from '../Functions.js';
import { EventSearchParams } from '../Request/Events.js';

/**
 * @see https://external.futureticketing.ie/v1/#private-resources-event
 */
export class Events extends PrivateClient {
    /**
     * @see https://external.futureticketing.ie/v1/#private-resources-event-list-post
     */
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
     * @see https://external.futureticketing.ie/v1/#private-resources-event-entry-get
     */
    getEvent = async (eventId: number | string): Promise<SingleEventResponse> => {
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

    /**
     * The documented equivalent of getEvent: the event, its products' entry figures and stiles
     * @see https://external.futureticketing.ie/v1/#private-resources-event-entry-get
     */
    getEventEntry = async (eventId: number | string): Promise<SingleEventResponse> => {
        const timeZone = this.getTimeZone();
        const money = this.getMoneyFormat();
        const id = numericPathSegment(eventId, 'eventId');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<ApiSingleEventResponse>(
            'get',
            `/private/event/entry/${id}`,
        );

        return toSingleEventResponse(response, timeZone, money);
    };

    /**
     * The event, its products' entry figures and every ticket scan
     * @see https://external.futureticketing.ie/v1/#private-resources-event-ticket-entryget
     */
    getEventTicketEntry = async (eventId: number | string): Promise<EventTicketEntryResponse> => {
        const timeZone = this.getTimeZone();
        const money = this.getMoneyFormat();
        const id = numericPathSegment(eventId, 'eventId');
        await this.generateAuthHeaders();
        const response = await this.makeRequest<ApiEventTicketEntryResponse>(
            'get',
            `/private/event/entryticket/${id}`,
        );

        return toEventTicketEntryResponse(response, timeZone, money);
    };

    /**
     * @see https://external.futureticketing.ie/v1/#private-resources-event-event-group-get
     */
    listEventGroups = async (): Promise<EventGroup[]> =>
        this.lookup<EventGroup>('/private/event/group');

    /**
     * @see https://external.futureticketing.ie/v1/#private-resources-event-event-category-type-get
     */
    listEventCategoryTypes = async (): Promise<EventCategoryType[]> =>
        this.lookup<EventCategoryType>('/private/event/category_type');

    /**
     * @see https://external.futureticketing.ie/v1/#private-resources-event-event-category-get
     */
    listEventCategories = async (): Promise<EventCategory[]> =>
        this.lookup<EventCategory>('/private/event/category');

    /**
     * Ticket transfer counts for an event
     * @see https://external.futureticketing.ie/v1/#private-resources-event-transfer-summary-get
     */
    getEventTransferSummary = async (eventId: number | string): Promise<EventTransferSummary> => {
        const id = numericPathSegment(eventId, 'eventId');
        await this.generateAuthHeaders();
        const summary = await this.makeRequest<ApiEventTransferSummary>(
            'get',
            `/private/event/transfer-summary/${id}`,
        );

        return toEventTransferSummary(summary);
    };

    private async lookup<T extends EventGroup | EventCategoryType | EventCategory>(
        path: string,
    ): Promise<T[]> {
        await this.generateAuthHeaders();
        const items = await this.makeRequest<
            (ApiEventGroup | ApiEventCategoryType | ApiEventCategory)[]
        >('get', path);

        return items.map((item) => toEventLookup<T>(item));
    }
}
