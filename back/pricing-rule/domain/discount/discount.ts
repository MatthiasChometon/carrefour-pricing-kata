import type { Discount } from './discount.type.ts';
import { InvalidPricingRuleError } from '../rule/invalid-pricing-rule.error.ts';

const MAX_PERCENTAGE = 100;
const HUNDREDTHS = 100;
/** Far below the gap between two hundredths, far above the binary noise of `0.29 * 100`. */
const FLOAT_TOLERANCE = 1e-9;

/** Returns the discount when its values make sense for its kind, throws otherwise. */
export const validateDiscount = (discount: Discount): Discount => {
  switch (discount.kind) {
    case 'percentage':
      assertPercentage(discount.percentageOff);
      return discount;
    case 'fixed_amount':
      assertWholeAtLeast(discount.amountOffCents, 1, 'amount_not_positive');
      return discount;
    case 'buy_x_get_y':
      assertWholeAtLeast(discount.buyQuantity, 1, 'quantity_below_one');
      assertWholeAtLeast(discount.getQuantity, 1, 'quantity_below_one');
      return discount;
  }
};

const assertPercentage = (percentage: number): void => {
  if (!Number.isFinite(percentage) || percentage <= 0 || percentage > MAX_PERCENTAGE) {
    throw new InvalidPricingRuleError('percentage_out_of_range');
  }
  const hundredths = percentage * HUNDREDTHS;
  if (Math.abs(hundredths - Math.round(hundredths)) > FLOAT_TOLERANCE) {
    throw new InvalidPricingRuleError('percentage_too_precise');
  }
};

const assertWholeAtLeast = (
  value: number,
  minimum: number,
  violation: 'amount_not_positive' | 'quantity_below_one',
): void => {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new InvalidPricingRuleError(violation);
  }
};
