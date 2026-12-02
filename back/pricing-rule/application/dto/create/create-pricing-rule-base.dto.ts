import { ApiPropertyOptional } from '@nestjs/swagger';
import { PRICING_RULE_DEFAULTS } from '../../../domain/rule/definition/pricing-rule-defaults.ts';
import { MAX_PRIORITY, MIN_PRIORITY } from '../../../domain/ranking/priority.ts';
import { PricingRuleFieldsDto } from '../fields/pricing-rule-fields.dto.ts';

/**
 * The shared fields of a new rule. Only the documentation of the fields that have a business
 * default is redeclared, to show that default, read from the domain; the validation is inherited.
 */
export abstract class CreatePricingRuleBaseDto extends PricingRuleFieldsDto {
  @ApiPropertyOptional({
    description: 'Higher wins between competing rules.',
    minimum: MIN_PRIORITY,
    maximum: MAX_PRIORITY,
    default: PRICING_RULE_DEFAULTS.priority,
    example: 50,
  })
  declare readonly priority?: number;

  @ApiPropertyOptional({
    description: 'Whether it adds up with the other rules of the line instead of competing.',
    default: PRICING_RULE_DEFAULTS.stackable,
    example: false,
  })
  declare readonly stackable?: boolean;
}
