import { DatabaseProbe } from '../domain/database-probe.ts';

/** A probe that never reaches the database, to drive the 503 path without stopping Postgres. */
export class UnreachableDatabase extends DatabaseProbe {
  isReachable(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
