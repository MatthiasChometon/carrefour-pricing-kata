import { ApiProperty } from '@nestjs/swagger';
import {
  QUOTE_DISCOUNT_KINDS,
  type QuoteDiscountKind,
} from '../../domain/discount/quote-discount-kind.ts';

export class AppliedRuleResponseDto {
  @ApiProperty({ example: 7 })
  readonly id!: number;

  @ApiProperty({ example: 'Drinks happy hour -20 %' })
  readonly name!: string;

  @ApiProperty({ enum: QUOTE_DISCOUNT_KINDS, example: 'percentage' })
  readonly kind!: QuoteDiscountKind;

  @ApiProperty({ description: 'What this rule took off the line, in cents.', example: 54 })
  readonly discountCents!: number;
}
