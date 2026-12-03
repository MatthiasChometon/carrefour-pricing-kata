import { ApiProperty } from '@nestjs/swagger';
import { ReportPeriodDto } from '../report-period.dto.ts';

/**
 * A correlation, not the causal effect of the rule: season and other rules move it too. The limits
 * are spelled out on `upliftRate` and in ADR 0027.
 */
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
      'Revenue after discounts of every line of the targeted products (to the rule segment) ' +
      'over the period: discounted by this rule, by another one or not at all. Both periods ' +
      'span the same number of Paris days, so totals compare as they are.',
    example: 6257052,
  })
  readonly periodRevenueCents!: number;

  @ApiProperty({
    description: 'The same revenue over the reference period.',
    example: 7150692,
  })
  readonly referenceRevenueCents!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      '(period - reference) / reference, 4 decimals; null when the reference revenue is zero. ' +
      'Limits: a correlation, not the effect of the rule. Season, weekdays and holidays (two ' +
      'periods of 30 days may hold 8 to 10 weekend days), stock-outs, price changes and other ' +
      'rules on the same products move it too; it counts every line of the targeted products, ' +
      'not only those the rule discounted; and it does not check that the rule was in force ' +
      'during the period nor out of force during the reference.',
    example: -0.125,
  })
  readonly upliftRate!: number | null;
}
