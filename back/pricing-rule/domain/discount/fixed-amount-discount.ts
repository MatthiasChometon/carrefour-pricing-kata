import { InvalidPricingRuleError } from '../rule/violations/invalid-pricing-rule.error.ts';
import { Discount } from './discount.ts';
import type { FixedAmountDiscountValue } from './discount-value.type.ts';

/** A whole number of cents off each unit, at least one. */
export class FixedAmountDiscount extends Discount {
  readonly kind = 'fixed_amount';

  private constructor(readonly amountOffCents: number) {
    super();
  }

  static of(amountOffCents: number): FixedAmountDiscount {
    if (!Number.isSafeInteger(amountOffCents) || amountOffCents < 1) {
      throw new InvalidPricingRuleError('amount_not_positive');
    }
    return new FixedAmountDiscount(amountOffCents);
  }

  /** From storage, trusted: the table constraints hold the same rules. */
  static restore(amountOffCents: number): FixedAmountDiscount {
    return new FixedAmountDiscount(amountOffCents);
  }

  toValue(): FixedAmountDiscountValue {
    return { kind: this.kind, amountOffCents: this.amountOffCents };
  }

  equals(other: Discount): boolean {
    return other instanceof FixedAmountDiscount && other.amountOffCents === this.amountOffCents;
  }

  smallestQuantityTakenFrom(): number {
    return 1;
  }

  /** Every product price would have to be known: never claimed. */
  takesAllOfEveryLine(): boolean {
    return false;
  }

  protected uncappedAmount(_unitPriceCents: number, quantity: number): number {
    return this.amountOffCents * quantity;
  }
}
