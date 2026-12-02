import type { Discount } from '../discount/discount.type.ts';
import type { RuleTarget, RuleTargetInput } from '../scope/rule-target.type.ts';
import type { TimeWindow } from '../scope/time-window.type.ts';

/** Everything a pricing manager edits, once validated. */
export type PricingRuleDefinition = {
  name: string;
  description: string | undefined;
  discount: Discount;
  target: RuleTarget;
  segmentCode: string | undefined;
  validFrom: Date;
  /** Exclusive; `undefined` means open-ended. */
  validUntil: Date | undefined;
  priority: number;
  stackable: boolean;
  /** No window means the rule applies at any time of its validity period. */
  windows: readonly TimeWindow[];
};

/** The same, as received: not validated yet, target ids still independent. */
export type PricingRuleDefinitionInput = Omit<PricingRuleDefinition, 'target'> & {
  target: RuleTargetInput;
};
