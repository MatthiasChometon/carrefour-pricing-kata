import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional, Matches } from 'class-validator';

/** A real calendar date written `YYYY-MM-DD` (IsISO8601 strict refuses 2026-02-30). */
const IsCalendarDay = (): PropertyDecorator =>
  applyDecorators(
    IsISO8601({ strict: true }),
    Matches(/^\d{4}-\d{2}-\d{2}$/, { message: '$property must be a date like 2026-11-01' }),
  );

/** Days of Europe/Paris, at most 366; by default the last 30 full days. */
export class DailyStatsQueryDto {
  @ApiPropertyOptional({
    description: 'First Paris day included. Defaults to 30 days before `to`.',
    format: 'date',
    example: '2026-11-01',
  })
  @IsOptional()
  @IsCalendarDay()
  readonly from?: string;

  @ApiPropertyOptional({
    description: 'First Paris day excluded. Defaults to today.',
    format: 'date',
    example: '2026-12-01',
  })
  @IsOptional()
  @IsCalendarDay()
  readonly to?: string;
}
