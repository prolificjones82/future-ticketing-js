import { Money, MoneyAmount } from './Money.js';

/**
 * The raw API shape of an SDK response type: Money as a number or string, Dates as strings, and
 * numbers and flags possibly sent as strings (e.g. `"1"`, `"0"`)
 */
export type ApiShape<T> = T extends Money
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
