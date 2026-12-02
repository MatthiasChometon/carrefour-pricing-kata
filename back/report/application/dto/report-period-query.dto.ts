import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsInstant } from '../../../shared/application/http/validation/is-instant.decorator.ts';

/** A half-open period of instants, at most 366 days; by default the last 30 days. */
export class ReportPeriodQueryDto {
  @ApiPropertyOptional({
    description:
      'First instant included, e.g. `2026-11-01T00:00:00+01:00`. Defaults to 30 days before `to`.',
  })
  @IsOptional()
  @IsInstant()
  readonly from?: string;

  @ApiPropertyOptional({
    description: 'First instant excluded. Defaults to now.',
  })
  @IsOptional()
  @IsInstant()
  readonly to?: string;
}
