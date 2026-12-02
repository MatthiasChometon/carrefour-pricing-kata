import { ArchivedRuleImmutableError } from './archived-rule-immutable.error.ts';
import { validateDiscount } from './discount.ts';
import type {
  PricingRuleDefinition,
  PricingRuleDefinitionInput,
} from './pricing-rule-definition.type.ts';
import type { PricingRulePatch } from './pricing-rule-patch.type.ts';
import type { PricingRule } from './pricing-rule.type.ts';
import { assertPriority } from './priority.ts';
import { normaliseDescription, normaliseName } from './rule-texts.ts';
import { toRuleTarget, toRuleTargetInput } from './rule-target.ts';
import { StaleVersionError } from './stale-version.error.ts';
import { validateTimeWindows } from './time-windows.ts';
import { assertValidityPeriod } from './validity-period.ts';

/** The single gate to a valid definition: every invariant of a rule is checked here. */
export const definePricingRule = (input: PricingRuleDefinitionInput): PricingRuleDefinition => {
  assertValidityPeriod(input.validFrom, input.validUntil);
  assertPriority(input.priority);
  return {
    name: normaliseName(input.name),
    description: normaliseDescription(input.description),
    discount: validateDiscount(input.discount),
    target: toRuleTarget(input.target),
    segmentCode: input.segmentCode,
    validFrom: input.validFrom,
    validUntil: input.validUntil,
    priority: input.priority,
    stackable: input.stackable,
    windows: validateTimeWindows(input.windows),
  };
};

/**
 * The definition a patch leads to. Archived rules are frozen and the patch must be based on the
 * current version; the merged result goes through the same checks as a new rule.
 */
export const patchPricingRule = (
  rule: PricingRule,
  { version, ...changes }: PricingRulePatch,
): PricingRuleDefinition => {
  if (rule.status === 'archived') {
    throw new ArchivedRuleImmutableError(rule.id);
  }
  if (rule.version !== version) {
    throw new StaleVersionError(rule.id, version);
  }
  return definePricingRule({ ...toDefinitionInput(rule), ...changes });
};

const toDefinitionInput = (rule: PricingRule): PricingRuleDefinitionInput => ({
  name: rule.name,
  description: rule.description,
  discount: rule.discount,
  target: toRuleTargetInput(rule.target),
  segmentCode: rule.segmentCode,
  validFrom: rule.validFrom,
  validUntil: rule.validUntil,
  priority: rule.priority,
  stackable: rule.stackable,
  windows: rule.windows,
});
