import type { PricingRuleKind } from '../discount/pricing-rule-kind.ts';
import type { PricingRuleSort, SortOrder } from './pricing-rule-sort.ts';
import type { PricingRuleStatus } from '../status/pricing-rule-status.ts';

/**
 * Filters of the rule list (all optional, combined with AND), its order (ties broken by id, so
 * pages never overlap) and the page to return.
 */
export type PricingRuleQuery = {
  status?: PricingRuleStatus;
  kind?: PricingRuleKind;
  productId?: number;
  categoryId?: number;
  segmentCode?: string;
  /** Only the rules in force at that instant: active, within their period and time windows. */
  activeAt?: Date;
  sort: PricingRuleSort;
  order: SortOrder;
  /** 1-based. */
  page: number;
  pageSize: number;
};
