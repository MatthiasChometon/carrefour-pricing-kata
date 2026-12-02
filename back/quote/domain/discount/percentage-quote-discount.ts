import type { Money } from '../money/money.ts';
import type { BasketLine } from './basket-line.ts';
import { QuoteDiscount } from './quote-discount.ts';

/** A percentage in basis points (33.33 % = 3333), of the amount left, rounded half up. */
export class PercentageQuoteDiscount extends QuoteDiscount {
  readonly kind = 'percentage';

  constructor(readonly basisPoints: number) {
    super();
  }

  protected uncappedAmount(_line: BasketLine, amountLeft: Money): Money {
    return amountLeft.percentage(this.basisPoints);
  }
}
