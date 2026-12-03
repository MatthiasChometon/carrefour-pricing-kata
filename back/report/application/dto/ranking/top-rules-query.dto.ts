import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import {
  EFFECTIVENESS_SORTS,
  type EffectivenessSort,
} from '../../../domain/effectiveness/ordering/effectiveness-sort.ts';
import {
  DEFAULT_RANKING_METRIC,
  DEFAULT_TOP_LIMIT,
  MAX_TOP_LIMIT,
  MIN_TOP_LIMIT,
} from '../../../domain/ranking/ranking-defaults.constants.ts';
import { ReportPeriodQueryDto } from '../report-period-query.dto.ts';

export class TopRulesQueryDto extends ReportPeriodQueryDto {
  @ApiPropertyOptional({
    enum: EFFECTIVENESS_SORTS,
    default: DEFAULT_RANKING_METRIC,
    description:
      '`attributedRevenue` splits a stacked line between its rules; `revenue` counts it whole ' +
      'for each, which favours the rules that stack.',
  })
  @IsOptional()
  @IsIn(EFFECTIVENESS_SORTS)
  readonly metric?: EffectivenessSort;

  @ApiPropertyOptional({
    description: 'Rules in each list.',
    minimum: MIN_TOP_LIMIT,
    maximum: MAX_TOP_LIMIT,
    default: DEFAULT_TOP_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_TOP_LIMIT)
  @Max(MAX_TOP_LIMIT)
  readonly limit?: number;
}
