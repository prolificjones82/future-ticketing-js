import { EventSearchParams } from './Events';

export type OrderDirection = 'asc' | 'desc';

export type OrderEvent = keyof EventSearchParams;
