import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsPositive, Max, Min } from 'class-validator';
import { MAX_PRODUCT_ID, MAX_QUANTITY } from './quote-validation.constants.ts';

export class QuoteLineRequestDto {
  @ApiProperty({ minimum: 1, maximum: MAX_PRODUCT_ID, example: 12 })
  @IsInt()
  @IsPositive()
  @Max(MAX_PRODUCT_ID)
  readonly productId!: number;

  @ApiProperty({ minimum: 1, maximum: MAX_QUANTITY, example: 3 })
  @IsInt()
  @Min(1)
  @Max(MAX_QUANTITY)
  readonly quantity!: number;
}
