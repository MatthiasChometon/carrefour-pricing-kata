import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import {
  EFFECTIVENESS_SORTS,
  type EffectivenessSort,
} from '../../../domain/effectiveness/effectiveness-sort.ts';
import { DEFAULT_TOP_LIMIT, MAX_TOP_LIMIT } from '../effectiveness/report-pagination.constants.ts';
import { ReportPeriodQueryDto } from '../report-period-query.dto.ts';

export class TopRulesQueryDto extends ReportPeriodQueryDto {
  @ApiPropertyOptional({ enum: EFFECTIVENESS_SORTS, default: 'revenue' })
  @IsOptional()
  @IsIn(EFFECTIVENESS_SORTS)
  readonly metric?: EffectivenessSort;

  @ApiPropertyOptional({
    description: 'Rules in each list.',
    minimum: 1,
    maximum: MAX_TOP_LIMIT,
    default: DEFAULT_TOP_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_TOP_LIMIT)
  readonly limit?: number;
}
