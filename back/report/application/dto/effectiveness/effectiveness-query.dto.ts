import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import {
  REPORTED_RULE_KINDS,
  type ReportedRuleKind,
} from '../../../domain/directory/reported-rule-vocabulary.ts';
import {
  EFFECTIVENESS_SORTS,
  type EffectivenessSort,
  SORT_ORDERS,
  type SortOrder,
} from '../../../domain/effectiveness/ordering/effectiveness-sort.ts';
import {
  DEFAULT_ORDER,
  DEFAULT_PAGE_SIZE,
  DEFAULT_SORT,
  FIRST_PAGE,
  MAX_PAGE,
  MAX_PAGE_SIZE,
  MIN_PAGE_SIZE,
} from '../../../domain/effectiveness/ordering/effectiveness-paging.constants.ts';
import { MAX_SEGMENT_CODE_LENGTH } from './segment-code.constants.ts';
import { ReportPeriodQueryDto } from '../report-period-query.dto.ts';

export class EffectivenessQueryDto extends ReportPeriodQueryDto {
  @ApiPropertyOptional({
    description: 'Only the receipts of this customer segment.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_SEGMENT_CODE_LENGTH)
  readonly segmentCode?: string;

  @ApiPropertyOptional({ enum: REPORTED_RULE_KINDS })
  @IsOptional()
  @IsIn(REPORTED_RULE_KINDS)
  readonly kind?: ReportedRuleKind;

  @ApiPropertyOptional({
    enum: EFFECTIVENESS_SORTS,
    default: DEFAULT_SORT,
    description:
      '`revenue` is the raw revenue (a stacked line counts for each of its rules), ' +
      '`attributedRevenue` the revenue split between the rules of a line.',
  })
  @IsOptional()
  @IsIn(EFFECTIVENESS_SORTS)
  readonly sort?: EffectivenessSort;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: DEFAULT_ORDER })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  readonly order?: SortOrder;

  @ApiPropertyOptional({ minimum: FIRST_PAGE, default: FIRST_PAGE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(FIRST_PAGE)
  @Max(MAX_PAGE)
  readonly page?: number;

  @ApiPropertyOptional({
    minimum: MIN_PAGE_SIZE,
    maximum: MAX_PAGE_SIZE,
    default: DEFAULT_PAGE_SIZE,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_PAGE_SIZE)
  @Max(MAX_PAGE_SIZE)
  readonly pageSize?: number;
}
