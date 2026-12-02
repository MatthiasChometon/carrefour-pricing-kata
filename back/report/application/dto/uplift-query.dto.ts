import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsInstant } from '../../../shared/application/http/validation/is-instant.decorator.ts';
import { ReportPeriodQueryDto } from './report-period-query.dto.ts';

/** The reference period: both bounds or neither, as long as the period, not overlapping it. */
export class UpliftQueryDto extends ReportPeriodQueryDto {
  @ApiPropertyOptional({
    description: 'First instant of the reference period. Defaults to `from` minus its length.',
    example: '2026-08-02T00:00:00+02:00',
  })
  @IsOptional()
  @IsInstant()
  readonly referenceFrom?: string;

  @ApiPropertyOptional({
    description: 'First instant excluded from the reference period. Defaults to `from`.',
    example: '2026-09-01T00:00:00+02:00',
  })
  @IsOptional()
  @IsInstant()
  readonly referenceTo?: string;
}
