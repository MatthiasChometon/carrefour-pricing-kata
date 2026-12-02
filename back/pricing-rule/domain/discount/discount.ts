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
}
