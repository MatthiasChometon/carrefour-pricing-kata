/** The columns the rule list can be sorted on; anything else is refused before reaching SQL. */
export const PRICING_RULE_SORTS = ['priority', 'name', 'validFrom', 'updatedAt'] as const;

export type PricingRuleSort = (typeof PRICING_RULE_SORTS)[number];

export const SORT_ORDERS = ['asc', 'desc'] as const;

export type SortOrder = (typeof SORT_ORDERS)[number];
