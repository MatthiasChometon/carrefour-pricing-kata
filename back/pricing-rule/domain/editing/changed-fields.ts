import type { PricingRuleDefinition } from '../rule/definition/pricing-rule-definition.ts';
import type { PricingRuleChange } from './pricing-rule-change.type.ts';

type Same = (stored: PricingRuleDefinition, candidate: PricingRuleDefinition) => boolean;

/** Each field compared by its value object; plain values (segment, stackable) by `===`. */
const SAME: Readonly<Record<PricingRuleChange, Same>> = {
  name: (stored, candidate) => stored.name.equals(candidate.name),
  description: (stored, candidate) => stored.description.equals(candidate.description),
  discount: (stored, candidate) => stored.discount.equals(candidate.discount),
  target: (stored, candidate) => stored.target.equals(candidate.target),
  segmentCode: (stored, candidate) => stored.segmentCode === candidate.segmentCode,
  validFrom: (stored, candidate) => stored.validity.startsLike(candidate.validity),
  validUntil: (stored, candidate) => stored.validity.endsLike(candidate.validity),
  priority: (stored, candidate) => stored.priority.equals(candidate.priority),
  stackable: (stored, candidate) => stored.stackable === candidate.stackable,
  windows: (stored, candidate) => stored.schedule.equals(candidate.schedule),
};

const FIELDS = Object.keys(SAME) as PricingRuleChange[];

/**
 * The fields whose value differs between the stored definition and the patched one: a client
 * that sends back the whole rule it read, with one field edited, changes only that field.
 */
export const changedFieldsOf = (
  stored: PricingRuleDefinition,
  candidate: PricingRuleDefinition,
): PricingRuleChange[] => FIELDS.filter((field) => !SAME[field](stored, candidate));
