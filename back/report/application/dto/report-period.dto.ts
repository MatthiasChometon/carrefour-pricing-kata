import { ApiProperty } from '@nestjs/swagger';

/** The half-open period actually reported on, defaults applied, in UTC. */
export class ReportPeriodDto {
  @ApiProperty({ description: 'First instant included.', example: '2026-10-31T23:00:00.000Z' })
  readonly from!: string;

  @ApiProperty({ description: 'First instant excluded.', example: '2026-11-30T23:00:00.000Z' })
  readonly to!: string;
}
