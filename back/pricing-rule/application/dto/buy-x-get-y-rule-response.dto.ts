import { ApiProperty } from '@nestjs/swagger';
import { PricingRuleResponseBaseDto } from './pricing-rule-response-base.dto.ts';

export class BuyXGetYRuleResponseDto extends PricingRuleResponseBaseDto {
  @ApiProperty({ enum: ['buy_x_get_y'] })
  readonly kind!: 'buy_x_get_y';

  @ApiProperty({ example: 2 })
  readonly buyQuantity!: number;

  @ApiProperty({ example: 1 })
  readonly getQuantity!: number;
}
