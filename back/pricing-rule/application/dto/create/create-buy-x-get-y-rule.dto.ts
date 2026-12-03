import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsNumber } from 'class-validator';
import { CreatePricingRuleBaseDto } from './create-pricing-rule-base.dto.ts';

export class CreateBuyXGetYRuleDto extends CreatePricingRuleBaseDto {
  @ApiProperty({ enum: ['buy_x_get_y'] })
  @Equals('buy_x_get_y')
  readonly kind!: 'buy_x_get_y';

  @ApiProperty({
    description:
      'Units of one product to buy, at least 1. Counted on each quote line alone: a category ' +
      'rule never adds up the units of two different products.',
    example: 2,
  })
  @IsNumber()
  readonly buyQuantity!: number;

  @ApiProperty({ description: 'Units of the same product offered on top, at least 1.', example: 1 })
  @IsNumber()
  readonly getQuantity!: number;
}
