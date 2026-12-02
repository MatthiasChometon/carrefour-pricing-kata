import { ApiProperty } from '@nestjs/swagger';
import { ReportPeriodDto } from '../report-period.dto.ts';
import { RuleEffectivenessDto } from './rule-effectiveness.dto.ts';

export class EffectivenessPageDto {
  @ApiProperty({ type: ReportPeriodDto })
  readonly period!: ReportPeriodDto;

  @ApiProperty({
    type: [RuleEffectivenessDto],
    description: 'Rules whose validity overlaps the period, unused ones included with zeros.',
  })
  readonly items!: RuleEffectivenessDto[];

  @ApiProperty({ example: 1 })
  readonly page!: number;

  @ApiProperty({ example: 20 })
  readonly pageSize!: number;

  @ApiProperty({ description: 'Rules matching the filters, all pages together.', example: 23 })
  readonly total!: number;
}
