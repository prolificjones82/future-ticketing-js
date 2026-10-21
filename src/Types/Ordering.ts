import { EventSearchParams } from '../Request/Events';

export type OrderDirection = 'asc' | 'desc';

export type OrderEvent = keyof EventSearchParams;
