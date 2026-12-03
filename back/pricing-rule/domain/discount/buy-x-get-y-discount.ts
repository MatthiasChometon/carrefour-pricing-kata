import { InvalidPricingRuleError } from '../rule/violations/invalid-pricing-rule.error.ts';
import { Discount } from './discount.ts';
import type { BuyXGetYDiscountValue } from './discount-value.type.ts';

/** Buy X units, get Y more free: both whole numbers of at least one. */
export class BuyXGetYDiscount extends Discount {
  readonly kind = 'buy_x_get_y';

  private constructor(
    readonly buyQuantity: number,
    readonly getQuantity: number,
  ) {
    super();
  }

  static of(buyQuantity: number, getQuantity: number): BuyXGetYDiscount {
    if (!isWholeAtLeastOne(buyQuantity) || !isWholeAtLeastOne(getQuantity)) {
      throw new InvalidPricingRuleError('quantity_below_one');
    }
    return new BuyXGetYDiscount(buyQuantity, getQuantity);
  }

  /** From storage, trusted: the table constraints hold the same rules. */
  static restore(buyQuantity: number, getQuantity: number): BuyXGetYDiscount {
    return new BuyXGetYDiscount(buyQuantity, getQuantity);
  }

  toValue(): BuyXGetYDiscountValue {
    return { kind: this.kind, buyQuantity: this.buyQuantity, getQuantity: this.getQuantity };
  }

  equals(other: Discount): boolean {
    return (
      other instanceof BuyXGetYDiscount &&
      other.buyQuantity === this.buyQuantity &&
      other.getQuantity === this.getQuantity
    );
  }

  /** Nothing off a line with fewer than X + Y units. */
  takesSomethingOffEveryLine(): boolean {
    return false;
  }

  /** At least the X units bought are paid for. */
  canTakeAllOf(): boolean {
    return false;
  }

  takesAllOfEveryLine(): boolean {
    return false;
  }
}

const isWholeAtLeastOne = (quantity: number): boolean =>
  Number.isSafeInteger(quantity) && quantity >= 1;
