import { InvalidReportPeriodError } from './invalid-report-period.error.ts';
import {
  DEFAULT_PERIOD_DAYS,
  MAX_PERIOD_DAYS,
  MILLISECONDS_PER_DAY,
} from './report-period.constants.ts';
import type { ReportPeriod } from './report-period.type.ts';
import type { RequestedPeriod } from './requested-period.type.ts';

/**
 * Fills the missing bounds: `to` defaults to now, `from` to 30 days before `to`. The period must
 * not be empty and lasts at most 366 days.
 */
export const resolvePeriod = (requested: RequestedPeriod, now: Date): ReportPeriod => {
  const to = requested.to ?? now;
  const from =
    requested.from ?? new Date(to.getTime() - DEFAULT_PERIOD_DAYS * MILLISECONDS_PER_DAY);
  checkPeriod({ from, to });
  return { from, to };
};

export const checkPeriod = (period: ReportPeriod): void => {
  if (period.from.getTime() >= period.to.getTime()) {
    throw new InvalidReportPeriodError('`from` must be before `to`.');
  }
  if (period.to.getTime() - period.from.getTime() > MAX_PERIOD_DAYS * MILLISECONDS_PER_DAY) {
    throw new InvalidReportPeriodError(`A report covers at most ${MAX_PERIOD_DAYS} days.`);
  }
};
