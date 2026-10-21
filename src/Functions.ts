import { EventResponse } from './Response/Types/Events';
import { ApiEventResponse } from './Types/Events';
import { Money } from './Types/Money';

export const toEventResponse = (event: ApiEventResponse): EventResponse => {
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
};
