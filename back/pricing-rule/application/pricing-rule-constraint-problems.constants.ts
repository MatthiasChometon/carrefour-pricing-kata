import type { ConstraintProblemMap } from '../../shared/application/http/problem-details/constraint-problems/constraint-problem-map.type.ts';
import { MAX_PRIORITY, MIN_PRIORITY } from '../domain/ranking/priority.ts';

/**
 * The pricing-rule constraints a client can trip over, registered by PricingRuleModule. The
 * missing references get the stable codes of the domain (`unknown_segment` of a quote).
 */
export const PRICING_RULE_CONSTRAINT_PROBLEMS: ConstraintProblemMap = {
  pricing_rule_product_fk: {
    detail: 'The targeted product does not exist.',
    code: 'unknown_product',
  },
  pricing_rule_category_fk: {
    detail: 'The targeted category does not exist.',
    code: 'unknown_category',
  },
  pricing_rule_segment_fk: {
    detail: 'The customer segment does not exist.',
    code: 'unknown_segment',
  },
  pricing_rule_single_target_ck: {
    detail: 'A pricing rule targets exactly one product or one category.',
  },
  pricing_rule_percentage_range_ck: {
    detail: 'A percentage discount must be greater than 0 and at most 100.',
  },
  pricing_rule_period_ck: { detail: 'The end of the validity period must be after its start.' },
  pricing_rule_priority_ck: {
    detail: `The priority must be between ${MIN_PRIORITY} and ${MAX_PRIORITY}.`,
  },
  pricing_rule_time_window_pk: { detail: 'This time window is already defined for the rule.' },
  pricing_rule_time_window_order_ck: { detail: 'A time window must end after it starts.' },
};
