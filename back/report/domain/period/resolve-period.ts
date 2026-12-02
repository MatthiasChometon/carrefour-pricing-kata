import { InvalidReportPeriodError } from './invalid-report-period.error.ts';
import { parisLengthOf, parisWallClockBefore } from '../calendar/paris-wall-clock.ts';
import {
  DEFAULT_PERIOD_DAYS,
  MAX_PERIOD_DAYS,
  MILLISECONDS_PER_DAY,
} from './report-period.constants.ts';
import type { ReportPeriod } from './report-period.type.ts';
import type { RequestedPeriod } from './requested-period.type.ts';

/**
 * Fills the missing bounds: `to` defaults to now, `from` to 30 days before `to`. The period must
 * not be empty and lasts at most 366 days. Days are Paris calendar days (23 or 25 hours on a
 * change of time).
 */
export const resolvePeriod = (requested: RequestedPeriod, now: Date): ReportPeriod => {
  const to = requested.to ?? now;
  const from =
    requested.from ?? parisWallClockBefore(to, DEFAULT_PERIOD_DAYS * MILLISECONDS_PER_DAY);
  checkPeriod({ from, to });
  return { from, to };
};

export const checkPeriod = (period: ReportPeriod): void => {
  if (period.from.getTime() >= period.to.getTime()) {
    throw new InvalidReportPeriodError('`from` must be before `to`.');
  }
  if (parisLengthOf(period) > MAX_PERIOD_DAYS * MILLISECONDS_PER_DAY) {
    throw new InvalidReportPeriodError(`A report covers at most ${MAX_PERIOD_DAYS} days.`);
  }
};
