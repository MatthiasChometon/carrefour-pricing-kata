import type { PricingRuleChange } from './pricing-rule-change.type.ts';
import type { PricingRulePatch } from './pricing-rule-patch.type.ts';
import type { PricingRule } from '../rule/pricing-rule.type.ts';
import { toRuleTargetInput } from '../scope/rule-target.ts';
import type { TimeWindow } from '../scope/time-window.type.ts';

type SameAsStored = (rule: PricingRule, patch: Required<PricingRulePatch>) => boolean;

/** Flat records (a discount, a target) are equal when every field of either one is equal. */
const sameFields = (left: object, right: object): boolean => {
  const leftFields = left as Record<string, unknown>;
  const rightFields = right as Record<string, unknown>;
  const keys = new Set([...Object.keys(leftFields), ...Object.keys(rightFields)]);
  return [...keys].every((key) => leftFields[key] === rightFields[key]);
};

const sameInstant = (left: Date | undefined, right: Date | undefined): boolean =>
  left?.getTime() === right?.getTime();

const windowKey = ({ isoWeekday, startsAt, endsAt }: TimeWindow): string =>
  `${String(isoWeekday)} ${startsAt} ${endsAt}`;

/** The windows form a set: their order carries no meaning. */
const sameWindows = (left: readonly TimeWindow[], right: readonly TimeWindow[]): boolean => {
  const leftKeys = left.map(windowKey).sort();
  const rightKeys = right.map(windowKey).sort();
  return (
    leftKeys.length === rightKeys.length && leftKeys.every((key, index) => key === rightKeys[index])
  );
};

const SAME_AS_STORED: Readonly<Record<PricingRuleChange, SameAsStored>> = {
  name: (rule, patch) => rule.name === patch.name,
  description: (rule, patch) => rule.description === patch.description,
  discount: (rule, patch) => sameFields(rule.discount, patch.discount),
  target: (rule, patch) => sameFields(toRuleTargetInput(rule.target), patch.target),
  segmentCode: (rule, patch) => rule.segmentCode === patch.segmentCode,
  validFrom: (rule, patch) => sameInstant(rule.validFrom, patch.validFrom),
  validUntil: (rule, patch) => sameInstant(rule.validUntil, patch.validUntil),
  priority: (rule, patch) => rule.priority === patch.priority,
  stackable: (rule, patch) => rule.stackable === patch.stackable,
  windows: (rule, patch) => sameWindows(rule.windows, patch.windows),
};

/**
 * The fields of the patch whose value differs from the stored rule: a client that sends back the
 * whole rule it read, with one field edited, changes only that field.
 */
export const changedFieldsOf = (
  rule: PricingRule,
  { version, ...changes }: PricingRulePatch,
): PricingRuleChange[] => {
  const patch = { version, ...changes } as Required<PricingRulePatch>;
  return (Object.keys(changes) as PricingRuleChange[]).filter(
    (field) => !SAME_AS_STORED[field](rule, patch),
  );
};
