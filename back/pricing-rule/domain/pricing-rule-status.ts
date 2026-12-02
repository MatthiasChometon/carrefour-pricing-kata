export const PRICING_RULE_STATUSES = ['draft', 'active', 'archived'] as const;

export type PricingRuleStatus = (typeof PRICING_RULE_STATUSES)[number];
