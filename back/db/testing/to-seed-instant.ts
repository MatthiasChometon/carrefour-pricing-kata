import type { Pool } from 'pg';

/**
 * The seed is written as if it ran on 2026-12-01 and translated by whole weeks to the week of the
 * run (`db/seed/0001_clear.sql`). Tests name seeded instants as written, in Paris wall-clock time
 * (`'2026-09-01 08:00'`), and get the instant of the seed actually loaded. The translation is read
 * back from the data: every product was created on 2026-08-01 as written.
 */
export const toSeedInstant = async (pool: Pool, writtenParisTime: string): Promise<string> => {
  const { rows } = await pool.query<{ instant: Date }>(
    `select ($1::timestamp + shift.days * interval '1 day') at time zone 'Europe/Paris' as instant
     from (
       select (min(created_at) at time zone 'Europe/Paris')::date - date '2026-08-01' as days
       from product
     ) as shift`,
    [writtenParisTime],
  );
  const instant = rows[0]?.instant;
  if (!instant) {
    throw new Error('No seeded product: load the seed before reading its calendar');
  }
  return instant.toISOString();
};
