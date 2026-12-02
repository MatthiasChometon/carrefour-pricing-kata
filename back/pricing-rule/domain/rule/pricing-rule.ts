import { ArchivedRuleImmutableError } from '../status/archived-rule-immutable.error.ts';
import { changedFieldsOf } from '../editing/changed-fields.ts';
import { validateDiscount } from '../discount/discount.ts';
import { InvalidPricingRuleError } from './invalid-pricing-rule.error.ts';
import type {
  PricingRuleDefinition,
  PricingRuleDefinitionInput,
} from './pricing-rule-definition.type.ts';
import { PricingRuleFrozenError } from '../editing/pricing-rule-frozen.error.ts';
import { frozenChangesOf } from '../status/pricing-rule-lifecycle.ts';
import type { PricingRulePatch } from '../editing/pricing-rule-patch.type.ts';
import type { PricingRule } from './pricing-rule.type.ts';
import { assertPriority } from '../discount/priority.ts';
import { normaliseDescription, normaliseName } from './rule-texts.ts';
import { toRuleTarget, toRuleTargetInput } from '../scope/rule-target.ts';
import { StaleVersionError } from '../editing/stale-version.error.ts';
import { validateTimeWindows } from '../scope/time-windows.ts';
import { assertValidityPeriod } from '../scope/validity-period.ts';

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
 * The definition a patch leads to. Archived rules are immutable, active rules partly frozen (see
 * the lifecycle) and the patch must be based on the current version; the merged result goes
 * through the same checks as a new rule.
 */
export const patchPricingRule = (
  rule: PricingRule,
  { version, ...changes }: PricingRulePatch,
  now: Date,
): PricingRuleDefinition => {
  if (rule.status === 'archived') {
    throw new ArchivedRuleImmutableError(rule.id);
  }
  if (rule.version !== version) {
    throw new StaleVersionError(rule.id, version);
  }
  if (rule.status === 'active') {
    assertActiveRuleChanges(rule, { version, ...changes }, now);
  }
  return definePricingRule({ ...toDefinitionInput(rule), ...changes });
};

/**
 * Only the changeable fields may differ from the stored rule, and a new end of validity must not
 * cut the rule in the past. An unchanged end, even already past, is left alone.
 */
const assertActiveRuleChanges = (rule: PricingRule, patch: PricingRulePatch, now: Date): void => {
  const changed = changedFieldsOf(rule, patch);
  const frozen = frozenChangesOf('active', changed);
  if (frozen.length > 0) {
    throw new PricingRuleFrozenError(rule.id, frozen);
  }
  if (
    changed.includes('validUntil') &&
    patch.validUntil !== undefined &&
    patch.validUntil.getTime() <= now.getTime()
  ) {
    throw new InvalidPricingRuleError('validity_end_past');
  }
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
