import type { PricingRule } from '../../rule/pricing-rule.ts';
import type { RuleReach } from '../scene/rule-reach.type.ts';
import { shareAMoment } from './share-a-moment.ts';

/**
 * Both rules are candidates for one same line from `now` on, as `POST /quotes` picks them: a
 * product both target, a customer both are open to, an instant both are in force at.
 */
export const rulesMeet = (left: RuleReach, right: RuleReach, now: Date): boolean =>
  shareAProduct(left, right) &&
  shareASegment(left.rule, right.rule) &&
  shareAMoment(left.rule, right.rule, now);

/** Same category, and one of them takes all of it or both take the same product. */
const shareAProduct = (left: RuleReach, right: RuleReach): boolean =>
  left.categoryId === right.categoryId &&
  (left.rule.target.toValue().type === 'category' ||
    right.rule.target.toValue().type === 'category' ||
    left.rule.target.equals(right.rule.target));

/** No segment means every customer. */
const shareASegment = (left: PricingRule, right: PricingRule): boolean =>
  left.segmentCode === undefined ||
  right.segmentCode === undefined ||
  left.segmentCode === right.segmentCode;
