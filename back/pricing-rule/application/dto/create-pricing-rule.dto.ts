import { CreateBuyXGetYRuleDto } from './create-buy-x-get-y-rule.dto.ts';
import { CreateFixedAmountRuleDto } from './create-fixed-amount-rule.dto.ts';
import { CreatePercentageRuleDto } from './create-percentage-rule.dto.ts';

/** A creation request: `kind` selects which discount fields are required and allowed. */
export type CreatePricingRuleDto =
  CreatePercentageRuleDto | CreateFixedAmountRuleDto | CreateBuyXGetYRuleDto;

export const CREATE_PRICING_RULE_VARIANTS = {
  percentage: CreatePercentageRuleDto,
  fixed_amount: CreateFixedAmountRuleDto,
  buy_x_get_y: CreateBuyXGetYRuleDto,
} as const;
