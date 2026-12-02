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
  Min,
  ValidateIf,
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

const isPresent = (_dto: object, value: unknown): boolean => value !== undefined;

/**
 * A partial update without `kind`: the discount stays as it is, so discount fields are rejected.
 * An absent field is kept; `null` clears the nullable ones (description, segment, end of validity).
 * Giving productId or categoryId replaces the target; giving timeWindows replaces all windows.
 */
export class UpdatePricingRuleBaseDto {
  @ApiProperty({ description: 'The version last read; 409 if the rule changed since.', example: 1 })
  @IsInt()
  @Min(1)
  readonly version!: number;

  @ApiPropertyOptional({ example: 'Coffee -15 % on Saturday evenings', maxLength: MAX_NAME_LENGTH })
  @ValidateIf(isPresent)
  @IsString()
  @MaxCharacters(MAX_NAME_LENGTH)
  readonly name?: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Loyalty week, extended',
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
    description: 'Retargets the rule to this product.',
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
    description: 'Retargets the rule to this category.',
    example: 3,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_CATEGORY_ID)
  readonly categoryId?: number | null;

  @ApiPropertyOptional({
    type: String,
    example: 'pass',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  readonly segmentCode?: string | null;

  @ApiPropertyOptional({ example: '2026-10-01T00:00:00+02:00' })
  @ValidateIf(isPresent)
  @IsInstant()
  readonly validFrom?: string;

  @ApiPropertyOptional({
    type: String,
    example: '2026-11-15T00:00:00+01:00',
    nullable: true,
  })
  @IsOptional()
  @IsInstant()
  readonly validUntil?: string | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 1000, example: 80 })
  @ValidateIf(isPresent)
  @IsNumber()
  readonly priority?: number;

  @ApiPropertyOptional({ example: true })
  @ValidateIf(isPresent)
  @IsBoolean()
  readonly stackable?: boolean;

  @ApiPropertyOptional({ type: [TimeWindowDto], description: 'Replaces every window; [] clears.' })
  @ValidateIf(isPresent)
  @IsArray()
  @ArrayMaxSize(MAX_TIME_WINDOWS)
  @ValidateNested({ each: true })
  @Type(() => TimeWindowDto)
  readonly timeWindows?: TimeWindowDto[];
}
