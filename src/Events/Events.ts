import { PrivateClient } from '../Client';
import { PaginatedResponse } from '../Response/PaginatedResponse';
import { EventProduct, EventResponse, SingleEventResponse } from '../Response/Types/Events';
import { EventSearchParams } from '../Types/Events';
import { OrderEvent } from '../Types/Ordering';
import { Money, MoneyAmount } from '../Types/Money';

type ApiEventProduct = Omit<EventProduct, 'price' | 'cost' | 'vat' | 'discount'> & {
    price: MoneyAmount;
    cost: MoneyAmount;
    vat: MoneyAmount;
    discount: MoneyAmount;
};

type ApiEventResponse = Omit<EventResponse, 'discount' | 'prebook_fee' | 'product'> & {
    discount: MoneyAmount;
    prebook_fee: MoneyAmount;
    product: ApiEventProduct[];
};

function toEventResponse(event: ApiEventResponse): EventResponse {
    return {
        ...event,
        discount: new Money(event.discount),
        prebook_fee: new Money(event.prebook_fee),
        product: event.product.map((product) => ({
            ...product,
            price: new Money(product.price),
            cost: new Money(product.cost),
            vat: new Money(product.vat),
            discount: new Money(product.discount),
        })),
    };
}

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
            `/private/event/${page}/${limit}/${order}`,
            data ?? null,
        );

        return {
            ...response,
            data: response.data.map(toEventResponse),
        };
    };

    getEvent = async (eventId: string): Promise<SingleEventResponse> => {
        this.generateAuthHeaders();
        return await this.makeRequest<SingleEventResponse>('get', `/private/event/get/${eventId}`);
    };
}
