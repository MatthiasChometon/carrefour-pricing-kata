import { discountOf } from '../../discount/discount-of.ts';
import type { Discount } from '../../discount/discount.ts';
import { Priority } from '../../ranking/priority.ts';
import { RuleTarget } from '../../scope/rule-target.ts';
import { ValidityPeriod } from '../../scope/validity-period.ts';
import { WeeklySchedule } from '../../scope/weekly-schedule.ts';
import type { PricingRuleDefinitionInput } from './pricing-rule-definition-input.type.ts';
import { normaliseDescription, normaliseName } from './rule-texts.ts';

/** Everything a pricing manager edits, once validated: value objects only. */
export type PricingRuleDefinition = {
  readonly name: string;
  readonly description: string | undefined;
  readonly discount: Discount;
  readonly target: RuleTarget;
  readonly segmentCode: string | undefined;
  readonly validity: ValidityPeriod;
  readonly priority: Priority;
  readonly stackable: boolean;
  readonly schedule: WeeklySchedule;
};

/**
 * The single gate to a valid definition: every invariant of a rule is checked here, through the
 * factories of its value objects, in a fixed order (the first broken rule is the one reported).
 */
export const definePricingRule = (input: PricingRuleDefinitionInput): PricingRuleDefinition => {
  const validity = ValidityPeriod.of(input.validFrom, input.validUntil);
  const priority = Priority.of(input.priority);
  return {
    name: normaliseName(input.name),
    description: normaliseDescription(input.description),
    discount: discountOf(input.discount),
    target: RuleTarget.of(input.target),
    segmentCode: input.segmentCode,
    validity,
    priority,
    stackable: input.stackable,
    schedule: WeeklySchedule.of(input.windows),
  };
};

/** Back to plain data, the shape a patch is merged into. */
export const definitionInputOf = (
  definition: PricingRuleDefinition,
): PricingRuleDefinitionInput => ({
  name: definition.name,
  description: definition.description,
  discount: definition.discount.toValue(),
  target: definition.target.toInput(),
  segmentCode: definition.segmentCode,
  validFrom: definition.validity.validFrom,
  validUntil: definition.validity.validUntil,
  priority: definition.priority.value,
  stackable: definition.stackable,
  windows: definition.schedule.toValue(),
});
