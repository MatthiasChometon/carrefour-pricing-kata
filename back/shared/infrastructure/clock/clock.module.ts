import { Global, Module } from '@nestjs/common';
import { CLOCK } from './clock.token.ts';
import { systemClock } from './system-clock.ts';

/** One clock for the whole app; a test module can override `CLOCK` to freeze time. */
@Global()
@Module({
  providers: [{ provide: CLOCK, useValue: systemClock }],
  exports: [CLOCK],
})
export class ClockModule {}
