import { ApiProperty } from '@nestjs/swagger';
import { ReportPeriodDto } from '../report-period.dto.ts';

/** A correlation, not the causal effect of the rule: season and other rules move it too. */
export class RuleUpliftDto {
  @ApiProperty({ example: 7 })
  readonly ruleId!: number;

  @ApiProperty({ type: ReportPeriodDto })
  readonly period!: ReportPeriodDto;

  @ApiProperty({
    type: ReportPeriodDto,
    description: 'As long as the period, before it by default.',
  })
  readonly reference!: ReportPeriodDto;

  @ApiProperty({
    description:
      'Revenue after discounts of every line of the targeted products (to the rule segment).',
    example: 6257052,
  })
  readonly periodRevenueCents!: number;

  @ApiProperty({ example: 7150692 })
  readonly referenceRevenueCents!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      '(period - reference) / reference, 4 decimals; null when the reference revenue is zero.',
    example: -0.125,
  })
  readonly upliftRate!: number | null;
}
