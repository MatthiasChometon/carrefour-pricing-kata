import { InvalidPricingRuleError } from '../rule/invalid-pricing-rule.error.ts';

export const MIN_PRIORITY = 0;

export const MAX_PRIORITY = 1000;

export const assertPriority = (priority: number): void => {
  if (!Number.isInteger(priority) || priority < MIN_PRIORITY || priority > MAX_PRIORITY) {
    throw new InvalidPricingRuleError('priority_out_of_range');
  }
};
