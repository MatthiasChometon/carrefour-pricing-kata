import type { DiscountValue } from '../discount/discount-value.type.ts';
import type { RuleTargetValue } from '../scope/rule-target-value.type.ts';
import type { TimeWindowValue } from '../scope/time-window-value.type.ts';
import type { PricingRuleStatus } from '../status/pricing-rule-status.ts';

/**
 * The state of a `PricingRule` as plain data: what the repository stores and reads back
 * (`toSnapshot` / `reconstitute`) and what the API answers. The aggregate decides every field
 * except the instants, which only the store sets.
 */
export type PricingRuleSnapshot = {
  readonly id: number;
  readonly name: string;
  readonly description: string | undefined;
  readonly discount: DiscountValue;
  readonly target: RuleTargetValue;
  readonly segmentCode: string | undefined;
  readonly validFrom: Date;
  /** Exclusive; `undefined` means open-ended. */
  readonly validUntil: Date | undefined;
  readonly priority: number;
  readonly stackable: boolean;
  /** Sorted by weekday then start; none means any time of the validity period. */
  readonly windows: readonly TimeWindowValue[];
  readonly status: PricingRuleStatus;
  /** Optimistic locking: incremented by every write. */
  readonly version: number;
  /**
   * The instants below are stamped by the store with the time of the writing transaction (the
   * same instant as the `audit_log` row of that write); `undefined` on a rule not stored yet.
   * When the rule went active; set from then on.
   */
  readonly activatedAt: Date | undefined;
  /** When the rule was archived. */
  readonly archivedAt: Date | undefined;
  readonly createdAt: Date | undefined;
  readonly updatedAt: Date | undefined;
};
