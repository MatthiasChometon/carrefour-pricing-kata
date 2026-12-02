import type { TargetStatus } from './pricing-rule-lifecycle.ts';
import type { PricingRuleStatus } from './pricing-rule-status.ts';

/** A guarded status write: applied only if the rule is still at `expectedVersion` and in `from`. */
export type StatusChange = {
  id: number;
  expectedVersion: number;
  to: TargetStatus;
  from: readonly PricingRuleStatus[];
};
