import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  Max,
  IsString,
  ValidateNested,
} from 'class-validator';
import { IsInstant } from '../../../../shared/application/http/validation/is-instant.decorator.ts';
import { MaxCharacters } from '../../../../shared/application/http/validation/max-characters.decorator.ts';
import {
  MAX_CATEGORY_ID,
  MAX_DESCRIPTION_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PRODUCT_ID,
  MAX_TIME_WINDOWS,
} from '../pricing-rule-validation.constants.ts';
import { TimeWindowDto } from '../time-window.dto.ts';

/** The fields every kind of rule shares. DTOs check the shape; the domain checks the values. */
export abstract class CreatePricingRuleBaseDto {
  @ApiProperty({ example: 'Coffee -10 % on Saturday evenings', maxLength: MAX_NAME_LENGTH })
  @IsString()
  @MaxCharacters(MAX_NAME_LENGTH)
  readonly name!: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Loyalty week',
    maxLength: MAX_DESCRIPTION_LENGTH,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxCharacters(MAX_DESCRIPTION_LENGTH)
  readonly description?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    maximum: MAX_PRODUCT_ID,
    description: 'Targeted product; exactly one of productId and categoryId.',
    example: 12,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_PRODUCT_ID)
  readonly productId?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    maximum: MAX_CATEGORY_ID,
    description: 'Targeted category; exactly one of productId and categoryId.',
    example: 3,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_CATEGORY_ID)
  readonly categoryId?: number | null;

  @ApiPropertyOptional({
    type: String,
    description: 'Restricts the rule to one customer segment; absent means every customer.',
    example: 'loyalty',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  readonly segmentCode?: string | null;

  @ApiProperty({
    description: 'Start of validity, inclusive.',
    example: '2026-10-01T00:00:00+02:00',
  })
  @IsInstant()
  readonly validFrom!: string;

  @ApiPropertyOptional({
    type: String,
    description: 'End of validity, exclusive; absent means open-ended.',
    example: '2026-11-01T00:00:00+01:00',
    nullable: true,
  })
  @IsOptional()
  @IsInstant()
  readonly validUntil?: string | null;

  @ApiPropertyOptional({
    description: 'Higher wins between competing rules.',
    minimum: 0,
    maximum: 1000,
    default: 0,
    example: 50,
  })
  @IsOptional()
  @IsNumber()
  readonly priority?: number;

  @ApiPropertyOptional({ default: false, example: false })
  @IsOptional()
  @IsBoolean()
  readonly stackable?: boolean;

  @ApiPropertyOptional({
    type: [TimeWindowDto],
    description: 'Weekly slots (Europe/Paris) the rule is limited to; none means at any time.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_TIME_WINDOWS)
  @ValidateNested({ each: true })
  @Type(() => TimeWindowDto)
  readonly timeWindows?: TimeWindowDto[];
}
