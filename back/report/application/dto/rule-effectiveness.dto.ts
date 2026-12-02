import { ApiProperty } from '@nestjs/swagger';
import { PRICING_RULE_KINDS } from '../../../pricing-rule/domain/pricing-rule-kind.ts';
import { PRICING_RULE_STATUSES } from '../../../pricing-rule/domain/pricing-rule-status.ts';

/** What one rule did over the period; money in integer cents. */
export class RuleEffectivenessDto {
  @ApiProperty({ example: 7 })
  readonly ruleId!: number;

  @ApiProperty({ example: 'Café : -10 % pour tous' })
  readonly name!: string;

  @ApiProperty({ enum: PRICING_RULE_KINDS, example: 'percentage' })
  readonly kind!: string;

  @ApiProperty({
    enum: PRICING_RULE_STATUSES.filter((status) => status !== 'draft'),
    description: 'A draft never applied to a sale, so it is never reported.',
    example: 'active',
  })
  readonly status!: string;

  @ApiProperty({ type: String, nullable: true, example: null })
  readonly segmentCode!: string | null;

  @ApiProperty({ description: 'Sale lines the rule discounted.', example: 3356 })
  readonly lines!: number;

  @ApiProperty({ description: 'Units on those lines.', example: 5381 })
  readonly units!: number;

  @ApiProperty({
    description:
      'What those lines cost after every discount on them. A line discounted by several ' +
      'stackable rules counts for each of them, so revenues of rules do not add up.',
    example: 6238859,
  })
  readonly revenueCents!: number;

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
