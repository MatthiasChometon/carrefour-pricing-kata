/**
 * The day the end-to-end seed is loaded "as of" (`oneprice.seed_today`, back/db/seed/0001_clear.sql).
 * The back's seed translates its calendar to the week of the run; pinned to the day its files are
 * written for, every seeded date stays the same from one run to the next, so the specs name
 * seeded periods and instants as written and the screenshots never drift with the calendar.
 */
export const SEED_TODAY = '2026-12-01';
