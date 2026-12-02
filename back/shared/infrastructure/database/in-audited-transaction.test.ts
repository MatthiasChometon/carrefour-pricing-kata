import type { Pool, PoolClient } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { inAuditedTransaction } from './in-audited-transaction.ts';

type FakeClient = { query: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> };

/** A client whose `rollback` fails when asked to, as on a connection the server dropped. */
const fakeClient = ({ rollbackFails }: { rollbackFails: boolean }): FakeClient => ({
  query: vi.fn((sql: string) =>
    rollbackFails && sql === 'rollback'
      ? Promise.reject(new Error('Connection terminated'))
      : Promise.resolve({ rows: [], rowCount: 0 }),
  ),
  release: vi.fn(),
});

const poolOf = (client: FakeClient): Pool =>
  ({ connect: () => Promise.resolve(client as unknown as PoolClient) }) as unknown as Pool;

describe('inAuditedTransaction', () => {
  it('commits, sets the actor locally and returns the connection to the pool', async () => {
    const client = fakeClient({ rollbackFails: false });

    const result = await inAuditedTransaction(poolOf(client), '7', () => Promise.resolve('done'));

    expect(result).toBe('done');
    expect(client.query.mock.calls.map(([sql]) => sql as string)).toEqual([
      'begin',
      "select set_config('oneprice.actor', $1, true)",
      'commit',
    ]);
    expect(client.release).toHaveBeenCalledExactlyOnceWith();
  });

  it('rolls back, rethrows the error and discards the connection with it', async () => {
    const client = fakeClient({ rollbackFails: false });
    const failure = new Error('insert failed');

    const attempt = inAuditedTransaction(poolOf(client), '7', () => Promise.reject(failure));

    await expect(attempt).rejects.toBe(failure);
    expect(client.query).toHaveBeenLastCalledWith('rollback');
    expect(client.release).toHaveBeenCalledExactlyOnceWith(failure);
  });

  it('keeps the original error when the rollback fails too', async () => {
    const client = fakeClient({ rollbackFails: true });
    const failure = new Error('insert failed');

    const attempt = inAuditedTransaction(poolOf(client), '7', () => Promise.reject(failure));

    await expect(attempt).rejects.toBe(failure);
    expect(client.release).toHaveBeenCalledExactlyOnceWith(failure);
  });
});
