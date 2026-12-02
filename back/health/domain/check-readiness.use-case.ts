import type { DatabaseProbe } from './database-probe.ts';
import type { Readiness } from './readiness.type.ts';

/** The API is ready once its database answers; the load balancer stops routing to it otherwise. */
export class CheckReadiness {
  constructor(private readonly database: DatabaseProbe) {}

  async execute(): Promise<Readiness> {
    return (await this.database.isReachable()) ? 'ready' : 'database_unreachable';
  }
}
