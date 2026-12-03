import type { PricingRule } from '../../rule/pricing-rule.ts';

/**
 * A rule and the products it reaches: the category of its target (its own, or its product's) and
 * the base price of the cheapest product it targets, undefined when it targets none.
 */
export type RuleReach = {
  rule: PricingRule;
  categoryId: number;
  cheapestPriceCents: number | undefined;
};
