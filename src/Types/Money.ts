export type MoneyAmount = number | string;

export type MoneyFormat = {
    /** ISO 4217 currency code, e.g. "GBP" or "EUR". Defaults to GBP. */
    currency?: string;
    /** BCP 47 locale used to format amounts, e.g. "en-GB" or "de-DE". Defaults to en-GB. */
    locale?: string;
};

export const DEFAULT_CURRENCY = 'GBP';
export const DEFAULT_LOCALE = 'en-GB';

const formatters = new Map<string, Intl.NumberFormat>();

/**
 * A cached currency formatter for `currency` in `locale`
 *
 * @throws RangeError when the currency code or locale isn't valid
 */
const formatterFor = (currency: string, locale: string): Intl.NumberFormat => {
    const key = `${locale}|${currency}`;
    let formatter = formatters.get(key);

    if (!formatter) {
        formatter = new Intl.NumberFormat(locale, { style: 'currency', currency });
        formatters.set(key, formatter);
    }

    return formatter;
};

/**
 * Fill in the default currency and locale, and check both are valid
 *
 * @throws RangeError when the currency code or locale isn't valid
 */
export const resolveMoneyFormat = ({
    currency = DEFAULT_CURRENCY,
    locale = DEFAULT_LOCALE,
}: MoneyFormat = {}): Required<MoneyFormat> => {
    const resolved = { currency: currency.toUpperCase(), locale };
    formatterFor(resolved.currency, resolved.locale);
    return resolved;
};

/** Currency codes the API sends that aren't ISO 4217 */
const API_CURRENCY_ALIASES: Record<string, string> = { STG: 'GBP' };

/**
 * The ISO currency code for a value the API sends (e.g. an order's `currency`): upper-cased, with
 * aliases such as `STG` mapped to `GBP`, or `fallback` when it's missing or empty
 */
export const currencyFromApi = (code: unknown, fallback: string): string => {
    if (typeof code !== 'string' || code.trim() === '') return fallback;

    const upper = code.trim().toUpperCase();
    return API_CURRENCY_ALIASES[upper] ?? upper;
};

export class Money {
    readonly amount: number;
    readonly currency: string;
    readonly locale: string;

    /**
     * @throws TypeError when `amount` isn't a finite number
     * @throws RangeError when the currency code or locale isn't valid
     */
    constructor(amount: MoneyAmount, format: MoneyFormat = {}) {
        const parsedAmount = typeof amount === 'number' ? amount : Number(amount);

        if (
            (typeof amount === 'string' && amount.trim() === '') ||
            !Number.isFinite(parsedAmount)
        ) {
            throw new TypeError('Money amount must be a finite number.');
        }

        const { currency, locale } = resolveMoneyFormat(format);

        this.amount = parsedAmount;
        this.currency = currency;
        this.locale = locale;
    }

    format(): string {
        return formatterFor(this.currency, this.locale).format(this.amount);
    }

    toString(): string {
        return this.format();
    }
}
