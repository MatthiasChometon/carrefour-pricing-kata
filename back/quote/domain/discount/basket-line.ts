import type { Money } from '../money/money.ts';

/** The two figures every discount of a basket line is computed from. */
export class BasketLine {
  constructor(
    readonly unitPrice: Money,
    readonly quantity: number,
  ) {}

  get baseTotal(): Money {
    return this.unitPrice.times(this.quantity);
  }
}
