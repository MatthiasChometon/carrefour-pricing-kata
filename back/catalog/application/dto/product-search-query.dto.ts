import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  DEFAULT_PRODUCT_LIMIT,
  MAX_PRODUCT_IDS,
  MAX_PRODUCT_LIMIT,
  MAX_SEARCH_LENGTH,
} from './catalog-limits.constants.ts';
import { toIdList } from './to-id-list.ts';

export class ProductSearchQueryDto {
  @ApiPropertyOptional({
    description: 'A part of the label (case-insensitive) or the start of the EAN.',
    maxLength: MAX_SEARCH_LENGTH,
    example: 'coffee',
  })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_SEARCH_LENGTH)
  readonly search?: string;

  @ApiPropertyOptional({
    type: String,
    description: `Comma-separated product ids to keep, at most ${String(MAX_PRODUCT_IDS)}.`,
    example: '12,7',
  })
  @IsOptional()
  @Transform(({ value }) => toIdList(value))
  @ArrayMaxSize(MAX_PRODUCT_IDS)
  @IsInt({ each: true })
  @IsPositive({ each: true })
  @Max(Number.MAX_SAFE_INTEGER, { each: true })
  readonly ids?: number[];

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_PRODUCT_LIMIT,
    default: DEFAULT_PRODUCT_LIMIT,
    example: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PRODUCT_LIMIT)
  readonly limit?: number;
}
