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
   * Takes at least one cent off any line of products costing `cheapestUnitPriceCents` or more,
   * whatever the quantity: on every such line, a quote counts the rule as a contender (ADR 0013).
   */
  abstract takesSomethingOffEveryLine(cheapestUnitPriceCents: number): boolean;

  /** Can take the whole price of a product costing `unitPriceCents`, whatever the quantity. */
  abstract canTakeAllOf(unitPriceCents: number): boolean;

  /** Takes the whole of every line, so a stackable rule chained after it finds nothing left. */
  abstract takesAllOfEveryLine(): boolean;
}
