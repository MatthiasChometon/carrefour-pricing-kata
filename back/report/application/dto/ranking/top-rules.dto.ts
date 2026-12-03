import { ApiProperty } from '@nestjs/swagger';
import { EFFECTIVENESS_SORTS } from '../../../domain/effectiveness/ordering/effectiveness-sort.ts';
import { ReportPeriodDto } from '../report-period.dto.ts';
import { RuleEffectivenessDto } from '../effectiveness/rule-effectiveness.dto.ts';

export class TopRulesDto {
  @ApiProperty({ type: ReportPeriodDto })
  readonly period!: ReportPeriodDto;

  @ApiProperty({ enum: EFFECTIVENESS_SORTS, example: 'attributedRevenue' })
  readonly metric!: string;

  @ApiProperty({ type: [RuleEffectivenessDto], description: 'Highest on the metric first.' })
  readonly top!: RuleEffectivenessDto[];

  @ApiProperty({
    type: [RuleEffectivenessDto],
    description: 'Lowest on the metric first: rules nobody used come here with their zeros.',
  })
  readonly flop!: RuleEffectivenessDto[];
}
