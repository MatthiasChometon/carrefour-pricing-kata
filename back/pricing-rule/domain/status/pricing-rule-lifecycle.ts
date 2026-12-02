import type { PricingRuleChange } from '../editing/pricing-rule-change.type.ts';
import type { PricingRuleStatus } from './pricing-rule-status.ts';

/** The statuses a rule can be moved to on request (a rule is born a draft). */
export type TargetStatus = Exclude<PricingRuleStatus, 'draft'>;

/**
 * draft → active, draft → archived, active → archived. Nothing leaves `archived` and nothing goes
 * back to `draft`: the sales attributed to a rule must keep meaning what they meant.
 */
const ALLOWED_SOURCES: Readonly<Record<TargetStatus, readonly PricingRuleStatus[]>> = {
  active: ['draft'],
  archived: ['draft', 'active'],
};

export const allowedSourcesOf = (target: TargetStatus): readonly PricingRuleStatus[] =>
  ALLOWED_SOURCES[target];

/**
 * What still changes once a rule is active: its wording, its rank and when it ends. What it does
 * (kind, discount, target, segment, start, windows, stacking) is frozen, so that every sale it
 * priced keeps meaning what it meant; changing that is archiving it and creating a new rule.
 * A draft changes freely and an archived rule not at all.
 */
const CHANGEABLE_WHEN_ACTIVE: readonly PricingRuleChange[] = [
  'name',
  'description',
  'priority',
  'validUntil',
];

/** The changed fields the status of the rule forbids (archived rules are refused upstream). */
export const frozenChangesOf = (
  status: PricingRuleStatus,
  changes: readonly PricingRuleChange[],
): PricingRuleChange[] =>
  status === 'active' ? changes.filter((change) => !CHANGEABLE_WHEN_ACTIVE.includes(change)) : [];
