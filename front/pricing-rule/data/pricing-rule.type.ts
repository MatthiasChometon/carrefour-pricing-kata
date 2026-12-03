import type { components } from '@/shared/api/schema';

type Schemas = components['schemas'];

/** A pricing rule as the API returns it: one shape per discount kind. */
export type PricingRule =
  | Schemas['PercentageRuleResponseDto']
  | Schemas['FixedAmountRuleResponseDto']
  | Schemas['BuyXGetYRuleResponseDto'];

export type PricingRulePage = Schemas['PricingRulePageDto'];

export type TimeWindow = Schemas['TimeWindowDto'];

/** The active rules that can keep a rule off a line (ADR 0028). */
export type RuleShadowing = Schemas['RuleShadowingDto'];

export type ShadowingRule = Schemas['ShadowingRuleDto'];

/** One rule as its page reads it: the rule and its shadowing. */
export type PricingRuleDetail = PricingRule & { shadowing: RuleShadowing };

export type RuleHistoryPage = Schemas['RuleHistoryPageDto'];

export type RuleHistoryEntry = Schemas['RuleHistoryEntryDto'];

export type FieldChange = Schemas['FieldChangeDto'];
