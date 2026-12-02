import type { Money } from '../money/money.ts';
import { assertWholeNumberAtLeast } from './whole-number-at-least.ts';

/** Value object: the two figures every discount of a basket line is computed from. */
export class BasketLine {
  private constructor(
    readonly unitPrice: Money,
    readonly quantity: number,
  ) {}

  /** Throws a `RangeError` unless `quantity` is a whole number of at least 1. */
  static of(unitPrice: Money, quantity: number): BasketLine {
    assertWholeNumberAtLeast(quantity, 1, 'A basket line quantity');
    return new BasketLine(unitPrice, quantity);
  }

  get baseTotal(): Money {
    return this.unitPrice.times(this.quantity);
  }
}
