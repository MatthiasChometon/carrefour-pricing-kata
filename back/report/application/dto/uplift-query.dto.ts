import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsInstant } from '../../../shared/application/http/validation/is-instant.decorator.ts';
import { ReportPeriodQueryDto } from './report-period-query.dto.ts';

/**
 * The reference period: both bounds or neither, the same number of Paris days as the period, not
 * overlapping it.
 */
export class UpliftQueryDto extends ReportPeriodQueryDto {
  @ApiPropertyOptional({
    description:
      'First instant of the reference period. Defaults to `from` minus the same number of Paris ' +
      'days (and hours). The reference must span exactly as many Paris days as the period: a ' +
      'month of 30 days compares with another month of 30 days (November with September), ' +
      'not with October (31 days); a change of time inside either period does not count.',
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
