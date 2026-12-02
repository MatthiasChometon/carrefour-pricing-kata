import { describe, expect, it } from 'vitest';
import { UnreachableDatabase } from '../testing/unreachable-database.ts';
import { CheckReadiness } from './check-readiness.use-case.ts';
import { DatabaseProbe } from './database-probe.ts';

class ReachableDatabase extends DatabaseProbe {
  isReachable(): Promise<boolean> {
    return Promise.resolve(true);
  }
}

describe('CheckReadiness', () => {
  it('is ready once the database answers', async () => {
    await expect(new CheckReadiness(new ReachableDatabase()).execute()).resolves.toBe('ready');
  });

  it('is not ready while the database is unreachable', async () => {
    await expect(new CheckReadiness(new UnreachableDatabase()).execute()).resolves.toBe(
      'database_unreachable',
    );
  });
});
