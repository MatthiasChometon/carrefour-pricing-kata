import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsInstant } from '../../../shared/application/http/validation/is-instant.decorator.ts';

/** A half-open period of instants, at most 366 days; by default the last 30 days. */
export class ReportPeriodQueryDto {
  @ApiPropertyOptional({
    description: 'First instant included. Defaults to 30 days before `to`.',
    example: '2026-11-01T00:00:00+01:00',
  })
  @IsOptional()
  @IsInstant()
  readonly from?: string;

  @ApiPropertyOptional({
    description: 'First instant excluded. Defaults to now.',
    example: '2026-12-01T00:00:00+01:00',
  })
  @IsOptional()
  @IsInstant()
  readonly to?: string;
}
