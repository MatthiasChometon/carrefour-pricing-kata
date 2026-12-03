import { freeUnitsOf } from '../ranking/free-units.ts';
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
  smallestQuantityTakenFrom(): number {
    return this.buyQuantity + this.getQuantity;
  }

  /** At least the X units bought are paid for. */
  takesAllOfEveryLine(): boolean {
    return false;
  }

  protected uncappedAmount(unitPriceCents: number, quantity: number): number {
    return unitPriceCents * freeUnitsOf(quantity, this.buyQuantity, this.getQuantity);
  }
}

const isWholeAtLeastOne = (quantity: number): boolean =>
  Number.isSafeInteger(quantity) && quantity >= 1;
