import { ClientConfig } from '../Client/ClientConfig.js';
import { OrderCreating } from './OrderCreating.js';
import { OrderRenewals } from './OrderRenewals.js';
import { OrderSearch } from './OrderSearch.js';

/**
 * All the order endpoints in one place, grouped as in the API docs:
 *
 * ```ts
 * const order = new Order(config);
 * await order.search.byId(123);
 * await order.create.add(newOrder);
 * await order.renewals.previous('customer@example.com');
 * ```
 *
 * Each group shares the same config and access token, and can also be created on its own.
 * @see https://external.futureticketing.ie/v1/#private-resources-orders
 */
export class Order {
    readonly renewals: OrderRenewals;
    readonly create: OrderCreating;
    readonly search: OrderSearch;

    /**
     * @param config ClientConfig | null Values not given fall back to FUTURE_TICKETING_* env vars
     */
    constructor(config: ClientConfig | null = null) {
        this.renewals = new OrderRenewals(config);
        this.create = new OrderCreating(config);
        this.search = new OrderSearch(config);
    }
}
