import {
    AddOrderResponse,
    HandlingFeeResponse,
    OrderResponse,
    OrderSummary,
    PaymentStatusResponse,
    PreviousOrder,
} from '../Response/Types/Orders.js';
import { ApiShape } from './Api.js';

export type OrderExpandType = 'order_payment' | 'order_balance' | 'organiser';

export type ApiOrderResponse = ApiShape<OrderResponse>;
export type ApiPreviousOrder = ApiShape<PreviousOrder>;
export type ApiAddOrderResponse = ApiShape<AddOrderResponse>;
export type ApiPaymentStatusResponse = ApiShape<PaymentStatusResponse>;
export type ApiHandlingFeeResponse = ApiShape<HandlingFeeResponse>;
export type ApiOrderSummary = ApiShape<OrderSummary>;
