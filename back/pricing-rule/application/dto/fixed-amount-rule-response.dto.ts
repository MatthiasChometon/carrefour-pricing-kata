import { ApiProperty } from '@nestjs/swagger';
import { PricingRuleResponseBaseDto } from './pricing-rule-response-base.dto.ts';

export class FixedAmountRuleResponseDto extends PricingRuleResponseBaseDto {
  @ApiProperty({ enum: ['fixed_amount'] })
  readonly kind!: 'fixed_amount';

  @ApiProperty({ example: 150 })
  readonly amountOffCents!: number;
}
