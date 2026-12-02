export const PRICING_RULE_KINDS = ['percentage', 'fixed_amount', 'buy_x_get_y'] as const;

export type PricingRuleKind = (typeof PRICING_RULE_KINDS)[number];
