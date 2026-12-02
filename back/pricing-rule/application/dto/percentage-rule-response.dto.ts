import { ApiProperty } from '@nestjs/swagger';
import { PricingRuleResponseBaseDto } from './pricing-rule-response-base.dto.ts';

export class PercentageRuleResponseDto extends PricingRuleResponseBaseDto {
  @ApiProperty({ enum: ['percentage'] })
  readonly kind!: 'percentage';

  @ApiProperty({ example: 10 })
  readonly percentageOff!: number;
}
