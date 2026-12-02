import type { Pool } from 'pg';
import { DatabaseProbe } from '../domain/database-probe.ts';

export class PgDatabaseProbe extends DatabaseProbe {
  constructor(private readonly pool: Pool) {
    super();
  }

  async isReachable(): Promise<boolean> {
    try {
      await this.pool.query('select 1');
      return true;
    } catch {
      return false;
    }
  }
}
