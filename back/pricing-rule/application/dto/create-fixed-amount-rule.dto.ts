import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsNumber } from 'class-validator';
import { CreatePricingRuleBaseDto } from './create-pricing-rule-base.dto.ts';

export class CreateFixedAmountRuleDto extends CreatePricingRuleBaseDto {
  @ApiProperty({ enum: ['fixed_amount'] })
  @Equals('fixed_amount')
  readonly kind!: 'fixed_amount';

  @ApiProperty({ description: 'Whole number of cents, greater than 0.', example: 150 })
  @IsNumber()
  readonly amountOffCents!: number;
}
