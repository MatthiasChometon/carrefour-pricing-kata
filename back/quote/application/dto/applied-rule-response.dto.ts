import { ApiProperty } from '@nestjs/swagger';
import type { QuoteDiscountKind } from '../../domain/line-pricing/quote-discount.type.ts';

const KINDS: QuoteDiscountKind[] = ['percentage', 'fixed_amount', 'buy_x_get_y'];

export class AppliedRuleResponseDto {
  @ApiProperty({ example: 7 })
  readonly id!: number;

  @ApiProperty({ example: 'Drinks happy hour -20 %' })
  readonly name!: string;

  @ApiProperty({ enum: KINDS, example: 'percentage' })
  readonly kind!: QuoteDiscountKind;

  @ApiProperty({ description: 'What this rule took off the line, in cents.', example: 54 })
  readonly discountCents!: number;
}
