import type { Money } from '../money/money.ts';
import type { BasketLine } from './basket-line.ts';
import { QuoteDiscount } from './quote-discount.ts';
import { assertWholeNumberAtLeast } from './whole-number-at-least.ts';

const WHOLE_IN_BASIS_POINTS = 10_000;

/** A percentage in basis points (33.33 % = 3333), of the amount left, rounded half up. */
export class PercentageQuoteDiscount extends QuoteDiscount {
  readonly kind = 'percentage';

  private constructor(readonly basisPoints: number) {
    super();
  }

  /** Throws a `RangeError` unless `basisPoints` is a whole number in [1, 10 000]. */
  static of(basisPoints: number): PercentageQuoteDiscount {
    assertWholeNumberAtLeast(basisPoints, 1, 'A percentage in basis points');
    if (basisPoints > WHOLE_IN_BASIS_POINTS) {
      throw new RangeError(
        `A percentage is at most 10 000 basis points, not ${String(basisPoints)}.`,
      );
    }
    return new PercentageQuoteDiscount(basisPoints);
  }

  protected uncappedAmount(_line: BasketLine, amountLeft: Money): Money {
    return amountLeft.percentage(this.basisPoints);
  }
}
