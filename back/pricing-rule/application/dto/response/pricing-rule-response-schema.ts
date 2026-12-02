import { byKind, type KindVariants } from '../../openapi/by-kind.ts';
import { BuyXGetYRuleResponseDto } from './buy-x-get-y-rule-response.dto.ts';
import { FixedAmountRuleResponseDto } from './fixed-amount-rule-response.dto.ts';
import { PercentageRuleResponseDto } from './percentage-rule-response.dto.ts';

export const RESPONSE_VARIANTS: KindVariants = {
  percentage: PercentageRuleResponseDto,
  fixed_amount: FixedAmountRuleResponseDto,
  buy_x_get_y: BuyXGetYRuleResponseDto,
};

/** One rule as the API returns it: one exact shape per kind. */
export const PRICING_RULE_SCHEMA = byKind(RESPONSE_VARIANTS);
