import type { DiscountValue } from './discount-value.type.ts';
import type { PricingRuleKind } from './pricing-rule-kind.ts';

/**
 * Value object: what a rule takes off. One subclass per kind, each checking its own values in
 * its factory, so no code outside them switches on the kind. Immutable; equal by value.
 */
export abstract class Discount {
  abstract readonly kind: PricingRuleKind;

  abstract toValue(): DiscountValue;

  /** Same kind and same values. */
  abstract equals(other: Discount): boolean;

  /**
   * What a quote takes off a line of `quantity` units at `unitPriceCents` when `amountLeftCents`
   * is still to pay (ADR 0013): the same amounts and rounding as `quote`, never more than left.
   */
  takenFrom(unitPriceCents: number, quantity: number, amountLeftCents: number): number {
    return Math.min(
      this.uncappedAmount(unitPriceCents, quantity, amountLeftCents),
      amountLeftCents,
    );
  }

  /** The smallest quantity of a line this discount takes something off. */
  abstract smallestQuantityTakenFrom(): number;

  /** Takes the whole of every line, so a stackable rule chained after it finds nothing left. */
  abstract takesAllOfEveryLine(): boolean;

  protected abstract uncappedAmount(
    unitPriceCents: number,
    quantity: number,
    amountLeftCents: number,
  ): number;
}
