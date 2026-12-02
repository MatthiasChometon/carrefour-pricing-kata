import { ApiProperty } from '@nestjs/swagger';
import { QuoteLineResponseDto } from './quote-line-response.dto.ts';

/** The priced basket; nothing is stored. */
export class QuoteResponseDto {
  @ApiProperty({ type: [QuoteLineResponseDto], description: 'In the order of the request.' })
  readonly lines!: QuoteLineResponseDto[];

  @ApiProperty({ description: 'Sum of the line base totals.', example: 1110 })
  readonly baseTotalCents!: number;

  @ApiProperty({ description: 'Sum of the line discounts.', example: 164 })
  readonly discountCents!: number;

  @ApiProperty({ description: 'Sum of the line totals.', example: 946 })
  readonly totalCents!: number;

  @ApiProperty({ description: 'The segment priced for.', example: 'loyalty' })
  readonly segmentCode!: string;

  @ApiProperty({
    description: 'The instant priced at, in UTC.',
    example: '2026-11-13T17:30:00.000Z',
  })
  readonly at!: string;
}
