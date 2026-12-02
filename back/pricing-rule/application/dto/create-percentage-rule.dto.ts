import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsNumber } from 'class-validator';
import { CreatePricingRuleBaseDto } from './create-pricing-rule-base.dto.ts';

export class CreatePercentageRuleDto extends CreatePricingRuleBaseDto {
  @ApiProperty({ enum: ['percentage'] })
  @Equals('percentage')
  readonly kind!: 'percentage';

  @ApiProperty({ description: 'In ]0, 100], at most 2 decimals.', example: 10 })
  @IsNumber()
  readonly percentageOff!: number;
}
