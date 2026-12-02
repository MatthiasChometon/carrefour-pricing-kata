import { InvalidPricingRuleError } from '../rule/invalid-pricing-rule.error.ts';

/** Half-open period `[validFrom, validUntil)`; an open end is always valid. */
export const assertValidityPeriod = (validFrom: Date, validUntil: Date | undefined): void => {
  if (validUntil !== undefined && validUntil.getTime() <= validFrom.getTime()) {
    throw new InvalidPricingRuleError('period_reversed');
  }
};
