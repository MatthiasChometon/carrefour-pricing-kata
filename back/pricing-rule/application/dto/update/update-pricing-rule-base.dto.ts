import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';
import { PricingRuleFieldsDto } from '../fields/pricing-rule-fields.dto.ts';

/**
 * A partial update without `kind`: the discount stays as it is, so discount fields are rejected.
 * An absent field is kept; `null` clears the nullable ones (description, segment, end of validity)
 * and is refused elsewhere (`skipNullProperties: false`). Giving productId or categoryId replaces
 * the target; giving timeWindows replaces all windows (`[]` clears them).
 */
export class UpdatePricingRuleBaseDto extends PartialType(PricingRuleFieldsDto, {
  skipNullProperties: false,
}) {
  @ApiProperty({ description: 'The version last read; 409 if the rule changed since.', example: 1 })
  @IsInt()
  @Min(1)
  readonly version!: number;
}
