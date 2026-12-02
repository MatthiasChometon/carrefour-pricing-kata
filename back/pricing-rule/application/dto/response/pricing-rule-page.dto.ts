import { ApiProperty } from '@nestjs/swagger';
import { PRICING_RULE_SCHEMA } from '../../openapi/pricing-rule-schemas.ts';

export class PricingRulePageDto {
  @ApiProperty({ type: 'array', items: PRICING_RULE_SCHEMA })
  readonly items!: unknown[];

  @ApiProperty({ example: 1 })
  readonly page!: number;

  @ApiProperty({ example: 20 })
  readonly pageSize!: number;

  @ApiProperty({ description: 'Rules matching the filters, all pages together.', example: 30 })
  readonly total!: number;
}
