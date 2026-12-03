import type { Type } from '@nestjs/common';
import { getSchemaPath } from '@nestjs/swagger';
import { CreateBuyXGetYRuleDto } from '../dto/create/create-buy-x-get-y-rule.dto.ts';
import { CreateFixedAmountRuleDto } from '../dto/create/create-fixed-amount-rule.dto.ts';
import { CreatePercentageRuleDto } from '../dto/create/create-percentage-rule.dto.ts';
import { RESPONSE_VARIANTS } from '../dto/response/pricing-rule-response-schema.ts';
import { RuleShadowingDto } from '../dto/response/shadowing/rule-shadowing.dto.ts';
import { UpdateBuyXGetYRuleDto } from '../dto/update/update-buy-x-get-y-rule.dto.ts';
import { UpdateFixedAmountRuleDto } from '../dto/update/update-fixed-amount-rule.dto.ts';
import { UpdatePercentageRuleDto } from '../dto/update/update-percentage-rule.dto.ts';
import { UpdatePricingRuleBaseDto } from '../dto/update/update-pricing-rule-base.dto.ts';
import { byKind } from './by-kind.ts';
import type { DiscriminatedSchema } from './discriminated-schema.type.ts';

export { PRICING_RULE_SCHEMA } from '../dto/response/pricing-rule-response-schema.ts';
export { PRICING_RULE_DETAIL_SCHEMA } from '../dto/response/shadowing/pricing-rule-detail-schema.ts';

export const CREATE_PRICING_RULE_SCHEMA = byKind({
  percentage: CreatePercentageRuleDto,
  fixed_amount: CreateFixedAmountRuleDto,
  buy_x_get_y: CreateBuyXGetYRuleDto,
});

/** Without `kind` the discount is kept; with it, the discount is replaced. */
export const UPDATE_PRICING_RULE_SCHEMA: DiscriminatedSchema = {
  oneOf: [
    { $ref: getSchemaPath(UpdatePricingRuleBaseDto) },
    { $ref: getSchemaPath(UpdatePercentageRuleDto) },
    { $ref: getSchemaPath(UpdateFixedAmountRuleDto) },
    { $ref: getSchemaPath(UpdateBuyXGetYRuleDto) },
  ],
};

/** Every class only referenced through `$ref`, to register with ApiExtraModels. */
export const PRICING_RULE_EXTRA_MODELS: Type[] = [
  ...Object.values(RESPONSE_VARIANTS),
  RuleShadowingDto,
  CreatePercentageRuleDto,
  CreateFixedAmountRuleDto,
  CreateBuyXGetYRuleDto,
  UpdatePricingRuleBaseDto,
  UpdatePercentageRuleDto,
  UpdateFixedAmountRuleDto,
  UpdateBuyXGetYRuleDto,
];
