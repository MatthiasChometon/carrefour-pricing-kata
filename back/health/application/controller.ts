import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../shared/application/http/access-control/public.decorator.ts';
import { ApiProblemResponses } from '../../shared/application/http/openapi/api-problem-responses.decorator.ts';
import { CheckReadiness } from '../domain/check-readiness.use-case.ts';
import { HEALTHY, type HealthStatus } from '../domain/health-status.type.ts';
import { HealthStatusDto } from './health-status.dto.ts';

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly checkReadiness: CheckReadiness) {}

  @Get('live')
  @ApiOkResponse({ type: HealthStatusDto, description: 'The process is up.' })
  live(): HealthStatus {
    return { status: HEALTHY };
  }

  @Get('ready')
  @ApiOkResponse({ type: HealthStatusDto, description: 'The database answers.' })
  @ApiProblemResponses({ 503: 'The database is unreachable.' })
  async ready(): Promise<HealthStatus> {
    if ((await this.checkReadiness.execute()) === 'database_unreachable') {
      throw new ServiceUnavailableException('The database is unreachable.');
    }
    return { status: HEALTHY };
  }
}
