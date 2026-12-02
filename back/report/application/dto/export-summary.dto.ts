import { ApiProperty } from '@nestjs/swagger';

/** What the warehouse now holds: every day of the period, replaced whole. */
export class ExportSummaryDto {
  @ApiProperty({ description: 'First Paris day exported.', format: 'date', example: '2026-11-30' })
  readonly from!: string;

  @ApiProperty({
    description: 'First Paris day not exported.',
    format: 'date',
    example: '2026-12-01',
  })
  readonly to!: string;

  @ApiProperty({ description: 'Days replaced, empty ones included.', example: 1 })
  readonly days!: number;

  @ApiProperty({ description: 'Rows written: one per day, rule and segment.', example: 42 })
  readonly rows!: number;

  @ApiProperty({
    description: 'Instant stamped on every exported row.',
    example: '2026-12-01T05:00:00.000Z',
  })
  readonly exportedAt!: string;
}
