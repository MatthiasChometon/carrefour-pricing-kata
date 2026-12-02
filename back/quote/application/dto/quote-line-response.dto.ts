import { ApiProperty } from '@nestjs/swagger';
import { AppliedRuleResponseDto } from './applied-rule-response.dto.ts';

export class QuoteLineResponseDto {
  @ApiProperty({ example: 12 })
  readonly productId!: number;

  @ApiProperty({ example: 'Sparkling water 1.5 L' })
  readonly label!: string;

  @ApiProperty({ example: 3 })
  readonly quantity!: number;

  @ApiProperty({ description: 'Shelf price of one unit, in cents.', example: 90 })
  readonly unitPriceCents!: number;

  @ApiProperty({ description: 'unitPriceCents × quantity.', example: 270 })
  readonly baseTotalCents!: number;

  @ApiProperty({ description: 'Sum of the applied rules.', example: 54 })
  readonly discountCents!: number;

  @ApiProperty({ description: 'baseTotalCents - discountCents, never negative.', example: 216 })
  readonly totalCents!: number;

  @ApiProperty({
    type: [AppliedRuleResponseDto],
    description: 'In the order they were applied (ADR 0013); empty when no rule applies.',
  })
  readonly appliedRules!: AppliedRuleResponseDto[];
}
