import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsNumber } from 'class-validator';
import { UpdatePricingRuleBaseDto } from './update-pricing-rule-base.dto.ts';

/** Replaces the discount with a fixed amount one. */
export class UpdateFixedAmountRuleDto extends UpdatePricingRuleBaseDto {
  @ApiProperty({ enum: ['fixed_amount'] })
  @Equals('fixed_amount')
  readonly kind!: 'fixed_amount';

  @ApiProperty({ example: 200 })
  @IsNumber()
  readonly amountOffCents!: number;
}
