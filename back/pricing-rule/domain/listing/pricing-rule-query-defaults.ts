import type { PricingRuleQuery } from './pricing-rule-query.type.ts';

/** The first page of 20 rules, highest priority first, when the client says nothing else. */
export const PRICING_RULE_QUERY_DEFAULTS = {
  sort: 'priority',
  order: 'desc',
  page: 1,
  pageSize: 20,
} as const satisfies Pick<PricingRuleQuery, 'sort' | 'order' | 'page' | 'pageSize'>;

type Defaulted = keyof typeof PRICING_RULE_QUERY_DEFAULTS;

/** The query as a client may send it: ordering and paging can be left out. */
export type PricingRuleQueryInput = Omit<PricingRuleQuery, Defaulted> &
  Partial<Pick<PricingRuleQuery, Defaulted>>;
