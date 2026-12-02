import type { DiscountValue } from '../discount/discount-value.type.ts';
import type { RuleTargetInput } from '../scope/rule-target-value.type.ts';
import type { TimeWindowValue } from '../scope/time-window-value.type.ts';

/**
 * A partial update. A present key replaces the value, an absent key keeps it; `undefined` on a
 * nullable field clears it. `discount`, `target` and `windows` are replaced as a whole.
 */
export type PricingRulePatch = {
  /** The version the client read; the update fails if the rule changed since. */
  version: number;
  name?: string;
  description?: string | undefined;
  discount?: DiscountValue;
  target?: RuleTargetInput;
  segmentCode?: string | undefined;
  validFrom?: Date;
  validUntil?: Date | undefined;
  priority?: number;
  stackable?: boolean;
  windows?: readonly TimeWindowValue[];
};
