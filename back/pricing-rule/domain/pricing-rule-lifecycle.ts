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
