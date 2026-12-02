import type { Type } from '@nestjs/common';
import { getSchemaPath } from '@nestjs/swagger';
import type { DiscriminatedSchema } from './discriminated-schema.type.ts';
import { BuyXGetYRuleResponseDto } from '../dto/response/buy-x-get-y-rule-response.dto.ts';
import { CreateBuyXGetYRuleDto } from '../dto/create/create-buy-x-get-y-rule.dto.ts';
import { CreateFixedAmountRuleDto } from '../dto/create/create-fixed-amount-rule.dto.ts';
import { CreatePercentageRuleDto } from '../dto/create/create-percentage-rule.dto.ts';
import { FixedAmountRuleResponseDto } from '../dto/response/fixed-amount-rule-response.dto.ts';
import { PercentageRuleResponseDto } from '../dto/response/percentage-rule-response.dto.ts';
import { UpdateBuyXGetYRuleDto } from '../dto/update/update-buy-x-get-y-rule.dto.ts';
import { UpdateFixedAmountRuleDto } from '../dto/update/update-fixed-amount-rule.dto.ts';
import { UpdatePercentageRuleDto } from '../dto/update/update-percentage-rule.dto.ts';
import { UpdatePricingRuleBaseDto } from '../dto/update/update-pricing-rule-base.dto.ts';

type KindVariants = { percentage: Type; fixed_amount: Type; buy_x_get_y: Type };

/** A `oneOf` discriminated by `kind`, so clients see one exact shape per kind of rule. */
const byKind = (variants: KindVariants): DiscriminatedSchema => ({
  oneOf: Object.values(variants).map((variant) => ({ $ref: getSchemaPath(variant) })),
  discriminator: {
    propertyName: 'kind',
    mapping: Object.fromEntries(
      Object.entries(variants).map(([kind, variant]) => [kind, getSchemaPath(variant)]),
    ),
  },
});

const RESPONSE_VARIANTS: KindVariants = {
  percentage: PercentageRuleResponseDto,
  fixed_amount: FixedAmountRuleResponseDto,
  buy_x_get_y: BuyXGetYRuleResponseDto,
};

export const PRICING_RULE_SCHEMA = byKind(RESPONSE_VARIANTS);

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
  CreatePercentageRuleDto,
  CreateFixedAmountRuleDto,
  CreateBuyXGetYRuleDto,
  UpdatePricingRuleBaseDto,
  UpdatePercentageRuleDto,
  UpdateFixedAmountRuleDto,
  UpdateBuyXGetYRuleDto,
];
