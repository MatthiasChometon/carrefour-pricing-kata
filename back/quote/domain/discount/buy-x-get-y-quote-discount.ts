import type { Money } from '../money/money.ts';
import type { BasketLine } from './basket-line.ts';
import { QuoteDiscount } from './quote-discount.ts';

/** floor(quantity / (X + Y)) × Y units free, at the unit price. */
export class BuyXGetYQuoteDiscount extends QuoteDiscount {
  readonly kind = 'buy_x_get_y';

  constructor(
    readonly buyQuantity: number,
    readonly getQuantity: number,
  ) {
    super();
  }

  protected uncappedAmount(line: BasketLine): Money {
    const freeUnits =
      Math.floor(line.quantity / (this.buyQuantity + this.getQuantity)) * this.getQuantity;
    return line.unitPrice.times(freeUnits);
  }
}
