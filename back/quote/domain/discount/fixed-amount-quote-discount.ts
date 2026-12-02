import type { Money } from '../money/money.ts';
import type { BasketLine } from './basket-line.ts';
import { QuoteDiscount } from './quote-discount.ts';

/** A fixed amount off each unit, so amount × quantity. */
export class FixedAmountQuoteDiscount extends QuoteDiscount {
  readonly kind = 'fixed_amount';

  constructor(readonly amountOff: Money) {
    super();
  }

  protected uncappedAmount(line: BasketLine): Money {
    return this.amountOff.times(line.quantity);
  }
}
