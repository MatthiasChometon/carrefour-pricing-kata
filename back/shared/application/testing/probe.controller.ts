import { Body, Controller, Get, Post } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.ts';
import { ProbePayloadDto } from './probe-payload.dto.ts';

/** Test-only routes that exercise the global guards, pipe and filter. Never imported by the app. */
@Controller('test-probe')
export class ProbeController {
  @Get('authenticated')
  authenticated(): { reached: true } {
    return { reached: true };
  }

  @Get('managers-only')
  @Roles('pricing_manager')
  managersOnly(): { reached: true } {
    return { reached: true };
  }

  @Post('payload')
  @Roles('pricing_manager', 'data_analyst')
  payload(@Body() payload: ProbePayloadDto): ProbePayloadDto {
    return payload;
  }

  @Get('crash')
  @Roles('pricing_manager')
  crash(): never {
    throw new Error('connection to 10.0.0.12 refused with password hunter2');
  }
}
