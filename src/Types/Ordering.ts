import { EventSearchParams } from '../Request/Events.js';

export type OrderDirection = 'asc' | 'desc';

export type OrderEvent = keyof EventSearchParams;
