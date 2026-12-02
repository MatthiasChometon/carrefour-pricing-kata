import type { PricingRuleKind } from './pricing-rule-kind.ts';
import type { PricingRuleStatus } from './pricing-rule-status.ts';

/** Filters of the rule list (all optional, combined with AND) and the page to return. */
export type PricingRuleQuery = {
  status?: PricingRuleStatus;
  kind?: PricingRuleKind;
  productId?: number;
  categoryId?: number;
  segmentCode?: string;
  /** Only the rules in force at that instant: active, within their period and time windows. */
  activeAt?: Date;
  /** 1-based. */
  page: number;
  pageSize: number;
};
