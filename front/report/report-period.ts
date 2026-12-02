import { addDays, parisDayStart } from '@/shared/format/paris-time';

const startOf = (day: string): Date => {
  const start = parisDayStart(day);
  if (start === undefined) {
    throw new Error(`Not a day: ${day}`);
  }
  return start;
};

/**
 * The API bounds of a period of Paris days, both included: from the first instant of `from` to
 * the first instant after `to`, so a day spans 23, 24 or 25 hours as the clocks say.
 */
export const periodInstants = (from: string, to: string): { from: string; to: string } => ({
  from: startOf(from).toISOString(),
  to: startOf(addDays(to, 1)).toISOString(),
});

/** The same period as `from` (included) to `to` (excluded) Paris days, for the daily report. */
export const periodDays = (from: string, to: string): { from: string; to: string } => ({
  from,
  to: addDays(to, 1),
});
