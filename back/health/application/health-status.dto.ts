import { ApiProperty } from '@nestjs/swagger';
import type { HealthStatus } from './health-status.type.ts';

export class HealthStatusDto implements HealthStatus {
  @ApiProperty({ enum: ['ok'] })
  readonly status!: 'ok';
}
