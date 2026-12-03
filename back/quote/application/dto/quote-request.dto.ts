import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { IsInstant } from '../../../shared/application/http/validation/is-instant.decorator.ts';
import { DEFAULT_SEGMENT_CODE } from '../../domain/request/default-segment.constants.ts';
import { QuoteLineRequestDto } from './quote-line-request.dto.ts';
import { MAX_QUOTE_LINES, MAX_SEGMENT_CODE_LENGTH } from './quote-validation.constants.ts';

const productIdOf = (line: QuoteLineRequestDto): unknown => line.productId;

/** A basket to price. One line per product: the quantity says how many. */
export class QuoteRequestDto {
  @ApiProperty({
    type: [QuoteLineRequestDto],
    minItems: 1,
    maxItems: MAX_QUOTE_LINES,
    description:
      'One line per product; a productId may appear only once. Each line is priced on its ' +
      'own: a buy X get Y rule counts the units of that line only, so a category "buy 2 get 1" ' +
      'never combines two different products.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_QUOTE_LINES)
  @ArrayUnique(productIdOf, { message: 'lines must not repeat a productId' })
  @ValidateNested({ each: true })
  @Type(() => QuoteLineRequestDto)
  readonly lines!: QuoteLineRequestDto[];

  @ApiPropertyOptional({
    description: 'The customer segment; 422 if it does not exist.',
    default: DEFAULT_SEGMENT_CODE,
    maxLength: MAX_SEGMENT_CODE_LENGTH,
    example: 'loyalty',
  })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_SEGMENT_CODE_LENGTH)
  readonly segmentCode?: string;

  @ApiPropertyOptional({
    description: 'The instant to price at, with an offset; defaults to now.',
    example: '2026-11-13T18:30:00+01:00',
  })
  @IsOptional()
  @IsInstant()
  readonly at?: string;
}
