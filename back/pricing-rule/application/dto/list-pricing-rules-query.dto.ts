import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsPositive, IsString, Max, Min } from 'class-validator';
import { IsInstant } from '../../../shared/application/http/validation/is-instant.decorator.ts';
import {
  PRICING_RULE_KINDS,
  type PricingRuleKind,
} from '../../domain/discount/pricing-rule-kind.ts';
import {
  PRICING_RULE_SORTS,
  SORT_ORDERS,
  type PricingRuleSort,
  type SortOrder,
} from '../../domain/listing/pricing-rule-sort.ts';
import {
  PRICING_RULE_STATUSES,
  type PricingRuleStatus,
} from '../../domain/status/pricing-rule-status.ts';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from './pagination.constants.ts';
import { MAX_CATEGORY_ID, MAX_PRODUCT_ID } from './pricing-rule-validation.constants.ts';

export class ListPricingRulesQueryDto {
  @ApiPropertyOptional({ enum: PRICING_RULE_STATUSES })
  @IsOptional()
  @IsIn(PRICING_RULE_STATUSES)
  readonly status?: PricingRuleStatus;

  @ApiPropertyOptional({ enum: PRICING_RULE_KINDS })
  @IsOptional()
  @IsIn(PRICING_RULE_KINDS)
  readonly kind?: PricingRuleKind;

  @ApiPropertyOptional({
    description: 'Rules targeting this product.',
    maximum: MAX_PRODUCT_ID,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @Max(MAX_PRODUCT_ID)
  readonly productId?: number;

  @ApiPropertyOptional({
    description: 'Rules targeting this category.',
    maximum: MAX_CATEGORY_ID,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @Max(MAX_CATEGORY_ID)
  readonly categoryId?: number;

  @ApiPropertyOptional({
    description: 'Rules restricted to this customer segment, e.g. `loyalty`.',
  })
  @IsOptional()
  @IsString()
  readonly segmentCode?: string;

  @ApiPropertyOptional({
    description:
      'Only the rules in force at this instant: active, within their validity period and, when ' +
      'they have time windows, within one of them (Europe/Paris), e.g. `2026-10-03T18:30:00+02:00`.',
  })
  @IsOptional()
  @IsInstant()
  readonly activeAt?: string;

  @ApiPropertyOptional({
    enum: PRICING_RULE_SORTS,
    default: 'priority',
    description: 'Sort column; ties are broken by ascending id.',
  })
  @IsOptional()
  @IsIn(PRICING_RULE_SORTS)
  readonly sort?: PricingRuleSort;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'desc' })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  readonly order?: SortOrder;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  readonly page?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_PAGE_SIZE,
    default: DEFAULT_PAGE_SIZE,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  readonly pageSize?: number;
}
