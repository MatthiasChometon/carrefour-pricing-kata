import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import {
  PRICING_RULE_KINDS,
  type PricingRuleKind,
} from '../../../pricing-rule/domain/pricing-rule-kind.ts';
import {
  EFFECTIVENESS_SORTS,
  type EffectivenessSort,
  SORT_ORDERS,
  type SortOrder,
} from '../../domain/effectiveness-sort.ts';
import { DEFAULT_REPORT_PAGE_SIZE, MAX_REPORT_PAGE_SIZE } from './report-pagination.constants.ts';
import { ReportPeriodQueryDto } from './report-period-query.dto.ts';

export class EffectivenessQueryDto extends ReportPeriodQueryDto {
  @ApiPropertyOptional({
    description: 'Only the receipts of this customer segment.',
    example: 'loyalty',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  readonly segmentCode?: string;

  @ApiPropertyOptional({ enum: PRICING_RULE_KINDS, example: 'percentage' })
  @IsOptional()
  @IsIn(PRICING_RULE_KINDS)
  readonly kind?: PricingRuleKind;

  @ApiPropertyOptional({ enum: EFFECTIVENESS_SORTS, default: 'revenue', example: 'discount' })
  @IsOptional()
  @IsIn(EFFECTIVENESS_SORTS)
  readonly sort?: EffectivenessSort;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'desc', example: 'desc' })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  readonly order?: SortOrder;

  @ApiPropertyOptional({ minimum: 1, default: 1, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  readonly page?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_REPORT_PAGE_SIZE,
    default: DEFAULT_REPORT_PAGE_SIZE,
    example: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_REPORT_PAGE_SIZE)
  readonly pageSize?: number;
}
