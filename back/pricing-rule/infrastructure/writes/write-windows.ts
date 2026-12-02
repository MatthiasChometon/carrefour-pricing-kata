import type { PoolClient } from 'pg';
import type { TimeWindowValue } from '../../domain/scope/time-window-value.type.ts';

/** One row per window, the rule id repeated; the window list is passed as parallel arrays. */
const INSERT_WINDOWS = `insert into pricing_rule_time_window (pricing_rule_id, iso_weekday, starts_at, ends_at)
  select $1, window_row.iso_weekday, window_row.starts_at, window_row.ends_at
  from unnest($2::smallint[], $3::time[], $4::time[])
    as window_row (iso_weekday, starts_at, ends_at)`;

/** A duplicate window fails on the primary key: nothing but the domain may hide it. */
export const insertWindows = async (
  client: PoolClient,
  ruleId: number,
  windows: readonly TimeWindowValue[],
): Promise<void> => {
  if (windows.length === 0) {
    return;
  }
  await client.query(INSERT_WINDOWS, windowParameters(ruleId, windows));
};

/**
 * Makes the stored windows equal to `windows` by touching only those that differ: a patch that
 * keeps the windows leaves no delete-and-reinsert noise in the audit trail. Once the stale rows
 * are gone, every remaining row is one of the new windows, so the insert skips them, and only
 * them: this is the one place where a conflict on the primary key is expected.
 */
export const replaceWindows = async (
  client: PoolClient,
  ruleId: number,
  windows: readonly TimeWindowValue[],
): Promise<void> => {
  const parameters = windowParameters(ruleId, windows);
  await client.query(
    `delete from pricing_rule_time_window stored
     where stored.pricing_rule_id = $1
       and not exists (
         select from unnest($2::smallint[], $3::time[], $4::time[])
           as window_row (iso_weekday, starts_at, ends_at)
         where (window_row.iso_weekday, window_row.starts_at, window_row.ends_at)
             = (stored.iso_weekday, stored.starts_at, stored.ends_at)
       )`,
    parameters,
  );
  if (windows.length > 0) {
    await client.query(
      `${INSERT_WINDOWS} on conflict on constraint pricing_rule_time_window_pk do nothing`,
      parameters,
    );
  }
};

const windowParameters = (
  ruleId: number,
  windows: readonly TimeWindowValue[],
): [number, number[], string[], string[]] => [
  ruleId,
  windows.map((window) => window.isoWeekday),
  windows.map((window) => window.startsAt),
  windows.map((window) => window.endsAt),
];
