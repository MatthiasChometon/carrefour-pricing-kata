import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsNumber } from 'class-validator';
import { UpdatePricingRuleBaseDto } from './update-pricing-rule-base.dto.ts';

/** Replaces the discount with a buy X get Y one. */
export class UpdateBuyXGetYRuleDto extends UpdatePricingRuleBaseDto {
  @ApiProperty({ enum: ['buy_x_get_y'] })
  @Equals('buy_x_get_y')
  readonly kind!: 'buy_x_get_y';

  @ApiProperty({ example: 3 })
  @IsNumber()
  readonly buyQuantity!: number;

  @ApiProperty({ example: 1 })
  @IsNumber()
  readonly getQuantity!: number;
}
