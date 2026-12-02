import { Controller, Get } from '@nestjs/common';
import type { Liveness } from './liveness.type.ts';

@Controller('health')
export class HealthController {
  @Get('live')
  live(): Liveness {
    return { status: 'ok' };
  }
}
