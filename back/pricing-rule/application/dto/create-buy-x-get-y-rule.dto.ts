import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsNumber } from 'class-validator';
import { CreatePricingRuleBaseDto } from './create-pricing-rule-base.dto.ts';

export class CreateBuyXGetYRuleDto extends CreatePricingRuleBaseDto {
  @ApiProperty({ enum: ['buy_x_get_y'] })
  @Equals('buy_x_get_y')
  readonly kind!: 'buy_x_get_y';

  @ApiProperty({ description: 'Units to buy, at least 1.', example: 2 })
  @IsNumber()
  readonly buyQuantity!: number;

  @ApiProperty({ description: 'Units offered on top, at least 1.', example: 1 })
  @IsNumber()
  readonly getQuantity!: number;
}
