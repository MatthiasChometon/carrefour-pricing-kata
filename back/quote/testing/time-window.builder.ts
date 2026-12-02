import type { Pool } from 'pg';

type TimeWindowRow = { isoWeekday: number; startsAt: string; endsAt: string };

/** Adds a weekly window (Europe/Paris wall clock) to a rule inserted by `insertPricingRule`. */
export const insertTimeWindow = async (
  pool: Pool,
  ruleId: number,
  { isoWeekday, startsAt, endsAt }: TimeWindowRow,
): Promise<void> => {
  await pool.query(
    `insert into pricing_rule_time_window (pricing_rule_id, iso_weekday, starts_at, ends_at)
     values ($1, $2, $3, $4)`,
    [ruleId, isoWeekday, startsAt, endsAt],
  );
};
