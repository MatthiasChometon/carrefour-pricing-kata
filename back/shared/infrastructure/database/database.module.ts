import { Global, Inject, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import pg from 'pg';
import { AppConfig } from '../config/app-config.ts';
import { createPool } from './pool.ts';

const createApplicationPool = ({ values: { database } }: AppConfig): pg.Pool => {
  const pool = createPool(database.url, database);
  pool.on('error', (error) => {
    new Logger('DatabasePool').error(`Idle client error: ${error.message}`);
  });
  return pool;
};

@Global()
@Module({
  providers: [{ provide: pg.Pool, useFactory: createApplicationPool, inject: [AppConfig] }],
  exports: [pg.Pool],
})
export class DatabaseModule implements OnApplicationShutdown {
  // Explicit token: tsc emits `Object` as design metadata for the CommonJS pg default import.
  constructor(@Inject(pg.Pool) private readonly pool: pg.Pool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
