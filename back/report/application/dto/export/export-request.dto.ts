import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsCalendarDay } from '../../../../shared/application/http/validation/is-calendar-day.decorator.ts';

/** Closed Paris days to export, at most 31; by default the last closed day. */
export class ExportRequestDto {
  @ApiPropertyOptional({
    description: 'First Paris day exported. Defaults to the day before `to`.',
    format: 'date',
    example: '2026-11-01',
  })
  @IsOptional()
  @IsCalendarDay()
  readonly from?: string;

  @ApiPropertyOptional({
    description:
      'First Paris day not exported. Defaults to the first day the daily statistics do not ' +
      'cover in full yet; a later day is refused.',
    format: 'date',
    example: '2026-12-01',
  })
  @IsOptional()
  @IsCalendarDay()
  readonly to?: string;
}
