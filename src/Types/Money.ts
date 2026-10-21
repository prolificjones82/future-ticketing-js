export type MoneyAmount = number | string;

const gbpFormatter = new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
});

export class Money {
    readonly amount: number;

    constructor(amount: MoneyAmount) {
        const parsedAmount = typeof amount === 'number' ? amount : Number(amount);

        if (
            (typeof amount === 'string' && amount.trim() === '') ||
            !Number.isFinite(parsedAmount)
        ) {
            throw new TypeError('Money amount must be a finite number.');
        }

        this.amount = parsedAmount;
    }

    format(): string {
        return gbpFormatter.format(this.amount);
    }

    toString(): string {
        return this.format();
    }
}
