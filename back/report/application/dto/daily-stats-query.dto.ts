import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsCalendarDay } from './is-calendar-day.decorator.ts';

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
