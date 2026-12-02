import type { PricingRuleSort, SortOrder } from '../../domain/listing/pricing-rule-sort.ts';

/** The only SQL ever spliced into the ORDER BY: fixed strings, picked by a validated key. */
export const SORT_COLUMNS: Readonly<Record<PricingRuleSort, string>> = {
  priority: 'r.priority',
  name: 'r.name',
  validFrom: 'r.valid_from',
  updatedAt: 'r.updated_at',
};

export const SORT_DIRECTIONS: Readonly<Record<SortOrder, string>> = {
  asc: 'asc',
  desc: 'desc',
};
