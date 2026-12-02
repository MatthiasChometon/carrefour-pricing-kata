import { InvalidStatusTransitionError } from './invalid-status-transition.error.ts';
import { PricingRuleExpiredError } from '../editing/pricing-rule-expired.error.ts';
import { allowedSourcesOf, type TargetStatus } from './pricing-rule-lifecycle.ts';
import type { PricingRule } from '../rule/pricing-rule.type.ts';
import { StaleVersionError } from '../editing/stale-version.error.ts';

/**
 * Checks a status change against the rule as read, in the same order as a patch: the lifecycle,
 * then the version the client read, then whether an activated rule could still apply at all.
 */
export const assertTransition = (
  rule: PricingRule,
  to: TargetStatus,
  expectedVersion: number,
  now: Date,
): void => {
  if (!allowedSourcesOf(to).includes(rule.status)) {
    throw new InvalidStatusTransitionError(rule.id, rule.status, to);
  }
  if (rule.version !== expectedVersion) {
    throw new StaleVersionError(rule.id, expectedVersion);
  }
  if (to === 'active' && rule.validUntil !== undefined && rule.validUntil <= now) {
    throw new PricingRuleExpiredError(rule.id, rule.validUntil);
  }
};
