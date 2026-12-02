import { Module } from '@nestjs/common';
import pg from 'pg';
import { HealthController } from './application/controller.ts';
import { CheckReadiness } from './domain/check-readiness.use-case.ts';
import { DatabaseProbe } from './domain/database-probe.ts';
import { PgDatabaseProbe } from './infrastructure/pg-database-probe.ts';

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: DatabaseProbe,
      useFactory: (pool: pg.Pool): DatabaseProbe => new PgDatabaseProbe(pool),
      inject: [pg.Pool],
    },
    {
      provide: CheckReadiness,
      useFactory: (database: DatabaseProbe): CheckReadiness => new CheckReadiness(database),
      inject: [DatabaseProbe],
    },
  ],
})
export class HealthModule {}
