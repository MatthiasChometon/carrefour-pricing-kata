import { freeUnitsOf } from '../../../pricing-rule/domain/public.ts';
import type { Money } from '../money/money.ts';
import type { BasketLine } from './basket-line.ts';
import { QuoteDiscount } from './quote-discount.ts';
import { assertWholeNumberAtLeast } from './whole-number-at-least.ts';

/** floor(quantity / (X + Y)) × Y units free, at the unit price. */
export class BuyXGetYQuoteDiscount extends QuoteDiscount {
  readonly kind = 'buy_x_get_y';

  private constructor(
    readonly buyQuantity: number,
    readonly getQuantity: number,
  ) {
    super();
  }

  /** Throws a `RangeError` unless both quantities are whole numbers of at least 1. */
  static of(buyQuantity: number, getQuantity: number): BuyXGetYQuoteDiscount {
    assertWholeNumberAtLeast(buyQuantity, 1, 'A buy quantity');
    assertWholeNumberAtLeast(getQuantity, 1, 'A get quantity');
    return new BuyXGetYQuoteDiscount(buyQuantity, getQuantity);
  }

  protected uncappedAmount(line: BasketLine): Money {
    return line.unitPrice.times(freeUnitsOf(line.quantity, this.buyQuantity, this.getQuantity));
  }
}
