import {
    AddOrderResponse,
    HandlingFeeResponse,
    OrderResponse,
    OrderSummary,
    PaymentStatusResponse,
    PreviousOrder,
} from '../Response/Types/Orders.js';
import { Money, MoneyAmount } from './Money.js';

export type OrderExpandType = 'order_payment' | 'order_balance' | 'organiser';

/**
 * The raw API shape of an SDK response type: Money as a number or string, Dates as strings, and
 * numbers and flags possibly sent as strings (e.g. `"1"`, `"0"`)
 */
type ApiShape<T> = T extends Money
    ? MoneyAmount
    : T extends Date
      ? string
      : T extends boolean
        ? boolean | number | string
        : T extends number
          ? number | string
          : T extends (infer U)[]
            ? ApiShape<U>[]
            : T extends object
              ? { [K in keyof T]: ApiShape<T[K]> }
              : T;

export type ApiOrderResponse = ApiShape<OrderResponse>;
export type ApiPreviousOrder = ApiShape<PreviousOrder>;
export type ApiAddOrderResponse = ApiShape<AddOrderResponse>;
export type ApiPaymentStatusResponse = ApiShape<PaymentStatusResponse>;
export type ApiHandlingFeeResponse = ApiShape<HandlingFeeResponse>;
export type ApiOrderSummary = ApiShape<OrderSummary>;
