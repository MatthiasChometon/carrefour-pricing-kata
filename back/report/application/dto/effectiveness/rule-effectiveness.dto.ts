import { ApiProperty } from '@nestjs/swagger';
import {
  REPORTED_RULE_KINDS,
  REPORTED_RULE_STATUSES,
  type ReportedRuleKind,
  type ReportedRuleStatus,
} from '../../../domain/directory/reported-rule-vocabulary.ts';

/** What one rule did over the period; money in integer cents. */
export class RuleEffectivenessDto {
  @ApiProperty({ example: 7 })
  readonly ruleId!: number;

  @ApiProperty({ example: 'Café : -10 % pour tous' })
  readonly name!: string;

  @ApiProperty({ enum: REPORTED_RULE_KINDS, example: 'percentage' })
  readonly kind!: ReportedRuleKind;

  @ApiProperty({
    enum: REPORTED_RULE_STATUSES,
    description: 'A draft never applied to a sale, so it is never reported.',
    example: 'active',
  })
  readonly status!: ReportedRuleStatus;

  @ApiProperty({ type: String, nullable: true, example: null })
  readonly segmentCode!: string | null;

  @ApiProperty({ description: 'Sale lines the rule discounted.', example: 3356 })
  readonly lines!: number;

  @ApiProperty({ description: 'Units on those lines.', example: 5381 })
  readonly units!: number;

  @ApiProperty({
    description:
      'Raw revenue: what those lines cost after every discount on them. A line discounted by ' +
      'several stackable rules counts whole for each of them, so the raw revenues of rules do ' +
      'not add up and favour rules that stack.',
    example: 6238859,
  })
  readonly revenueCents!: number;

  @ApiProperty({
    description:
      'Attributed revenue: the total of each of those lines split between the rules applied ' +
      'to it, pro rata of what each took off, exact to the cent (largest remainder, ties to the ' +
      'lowest rule id). Equals `revenueCents` when no line was stacked; over all rules it adds ' +
      'up to the revenue of the discounted lines.',
    example: 6131502,
  })
  readonly attributedRevenueCents!: number;

  @ApiProperty({ description: 'What this rule alone took off.', example: 538100 })
  readonly discountCents!: number;

  @ApiProperty({ description: 'Receipts with at least one line it discounted.', example: 2808 })
  readonly sales!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Average total of those receipts, after discounts; null without receipt.',
    example: 7887,
  })
  readonly averageBasketCents!: number | null;

  @ApiProperty({
    description:
      'Receipts of the period made while the rule was valid, to its segment when it has one ' +
      'and inside one of its time windows (Europe/Paris) when it has some.',
    example: 9647,
  })
  readonly eligibleSales!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      '`sales / eligibleSales`, 4 decimals (0.2911 = 29.11 %); null when no receipt was eligible.',
    example: 0.2911,
  })
  readonly usageRate!: number | null;
}
