import { InvalidPricingRuleError } from '../rule/invalid-pricing-rule.error.ts';
import type { RuleTarget, RuleTargetInput } from './rule-target.type.ts';

export const toRuleTarget = ({ productId, categoryId }: RuleTargetInput): RuleTarget => {
  if (productId !== undefined && categoryId === undefined) {
    return { type: 'product', productId };
  }
  if (categoryId !== undefined && productId === undefined) {
    return { type: 'category', categoryId };
  }
  throw new InvalidPricingRuleError('single_target');
};

export const toRuleTargetInput = (target: RuleTarget): RuleTargetInput =>
  target.type === 'product'
    ? { productId: target.productId, categoryId: undefined }
    : { productId: undefined, categoryId: target.categoryId };
