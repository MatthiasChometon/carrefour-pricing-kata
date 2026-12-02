import { UpdateBuyXGetYRuleDto } from './update-buy-x-get-y-rule.dto.ts';
import { UpdateFixedAmountRuleDto } from './update-fixed-amount-rule.dto.ts';
import { UpdatePercentageRuleDto } from './update-percentage-rule.dto.ts';
import type { UpdatePricingRuleBaseDto } from './update-pricing-rule-base.dto.ts';

/** A partial update: with `kind`, the discount is replaced and its fields are required. */
export type UpdatePricingRuleDto =
  | UpdatePricingRuleBaseDto
  | UpdatePercentageRuleDto
  | UpdateFixedAmountRuleDto
  | UpdateBuyXGetYRuleDto;

export const UPDATE_PRICING_RULE_VARIANTS = {
  percentage: UpdatePercentageRuleDto,
  fixed_amount: UpdateFixedAmountRuleDto,
  buy_x_get_y: UpdateBuyXGetYRuleDto,
} as const;
