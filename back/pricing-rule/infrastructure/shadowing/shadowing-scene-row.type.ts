import type { PricingRuleRow } from '../rows/pricing-rule-row.type.ts';

/** A rule as the scene query returns it: the rule, the category it reaches, its cheapest price. */
export type ShadowingSceneRow = PricingRuleRow & {
  reached_category_id: number;
  cheapest_price_cents: number | null;
};
