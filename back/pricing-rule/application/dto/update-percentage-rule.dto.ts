import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsNumber } from 'class-validator';
import { UpdatePricingRuleBaseDto } from './update-pricing-rule-base.dto.ts';

/** Replaces the discount with a percentage one. */
export class UpdatePercentageRuleDto extends UpdatePricingRuleBaseDto {
  @ApiProperty({ enum: ['percentage'] })
  @Equals('percentage')
  readonly kind!: 'percentage';

  @ApiProperty({ example: 15 })
  @IsNumber()
  readonly percentageOff!: number;
}
