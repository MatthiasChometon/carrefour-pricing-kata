import type { DiscountValue } from '../../discount/discount-value.type.ts';
import type { RuleTargetInput } from '../../scope/rule-target-value.type.ts';
import type { TimeWindowValue } from '../../scope/time-window-value.type.ts';

/** Everything a pricing manager edits, as received: plain data, not validated yet. */
export type PricingRuleDefinitionInput = {
  name: string;
  description: string | undefined;
  discount: DiscountValue;
  target: RuleTargetInput;
  segmentCode: string | undefined;
  validFrom: Date;
  /** Exclusive; `undefined` means open-ended. */
  validUntil: Date | undefined;
  priority: number;
  stackable: boolean;
  /** No window means the rule applies at any time of its validity period. */
  windows: readonly TimeWindowValue[];
};

/** A new rule may leave out what has a business default (see `PRICING_RULE_DEFAULTS`). */
export type NewPricingRuleInput = Omit<
  PricingRuleDefinitionInput,
  'priority' | 'stackable' | 'windows'
> &
  Partial<Pick<PricingRuleDefinitionInput, 'priority' | 'stackable' | 'windows'>>;
