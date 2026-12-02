import type { Money } from '../money/money.ts';
import type { BasketLine } from './basket-line.ts';
import { QuoteDiscount } from './quote-discount.ts';

/** A fixed amount off each unit, so amount × quantity. */
export class FixedAmountQuoteDiscount extends QuoteDiscount {
  readonly kind = 'fixed_amount';

  private constructor(readonly amountOff: Money) {
    super();
  }

  /** Throws a `RangeError` unless the amount is at least 1 cent. */
  static of(amountOff: Money): FixedAmountQuoteDiscount {
    if (!amountOff.isPositive()) {
      throw new RangeError('A fixed amount off is at least 1 cent, not 0.');
    }
    return new FixedAmountQuoteDiscount(amountOff);
  }

  protected uncappedAmount(line: BasketLine): Money {
    return this.amountOff.times(line.quantity);
  }
}
