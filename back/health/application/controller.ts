import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../shared/application/http/access-control/public.decorator.ts';
import { ApiProblemResponses } from '../../shared/application/http/openapi/api-problem-responses.decorator.ts';
import { DatabaseProbe } from '../domain/database-probe.ts';
import { HealthStatusDto } from './health-status.dto.ts';
import type { HealthStatus } from './health-status.type.ts';

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseProbe) {}

  @Get('live')
  @ApiOkResponse({ type: HealthStatusDto, description: 'The process is up.' })
  live(): HealthStatus {
    return { status: 'ok' };
  }

  @Get('ready')
  @ApiOkResponse({ type: HealthStatusDto, description: 'The database answers.' })
  @ApiProblemResponses({ 503: 'The database is unreachable.' })
  async ready(): Promise<HealthStatus> {
    if (!(await this.database.isReachable())) {
      throw new ServiceUnavailableException('The database is unreachable.');
    }
    return { status: 'ok' };
  }
}
