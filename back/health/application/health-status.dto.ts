import { ApiProperty } from '@nestjs/swagger';
import { HEALTHY, type HealthStatus } from '../domain/health-status.type.ts';

export class HealthStatusDto implements HealthStatus {
  @ApiProperty({ enum: [HEALTHY] })
  readonly status!: typeof HEALTHY;
}
