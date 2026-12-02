import type { components } from '@/shared/api/schema';

type Schemas = components['schemas'];

/** A pricing rule as the API returns it: one shape per discount kind. */
export type PricingRule =
  | Schemas['PercentageRuleResponseDto']
  | Schemas['FixedAmountRuleResponseDto']
  | Schemas['BuyXGetYRuleResponseDto'];

export type PricingRulePage = Schemas['PricingRulePageDto'];

export type TimeWindow = Schemas['TimeWindowDto'];

export const PRICING_RULE_KINDS = ['percentage', 'fixed_amount', 'buy_x_get_y'] as const;

export type PricingRuleKind = (typeof PRICING_RULE_KINDS)[number];

export const PRICING_RULE_STATUSES = ['draft', 'active', 'archived'] as const;

export type PricingRuleStatus = (typeof PRICING_RULE_STATUSES)[number];
