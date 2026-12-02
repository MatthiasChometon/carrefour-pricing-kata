import type { PricingRule } from '../rule/pricing-rule.type.ts';

/** One page of rules, ordered by priority (highest first) then id. */
export type PricingRulePage = {
  items: PricingRule[];
  page: number;
  pageSize: number;
  /** Number of rules matching the filters, all pages together. */
  total: number;
};
