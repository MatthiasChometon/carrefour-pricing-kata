import { InvalidReportPeriodError } from './invalid-report-period.error.ts';
import { parisLengthOf, parisWallClockBefore } from '../calendar/paris-wall-clock.ts';
import type { ReportPeriod } from './report-period.type.ts';
import type { RequestedPeriod } from './requested-period.type.ts';
import { checkPeriod } from './resolve-period.ts';

/**
 * The period an uplift is measured against: given in full, or by default the period of the same
 * length just before. It must last as long as the period (revenues of unequal lengths do not
 * compare) and must not overlap it. Lengths are Paris calendar lengths: a week across a change
 * of time (167 or 169 hours) compares with any other week.
 */
export const resolveReference = (
  period: ReportPeriod,
  { from, to }: RequestedPeriod,
): ReportPeriod => {
  if (from === undefined && to === undefined) {
    return { from: parisWallClockBefore(period.from, parisLengthOf(period)), to: period.from };
  }
  if (from === undefined || to === undefined) {
    throw new InvalidReportPeriodError('Give both `referenceFrom` and `referenceTo`, or neither.');
  }
  const reference = { from, to };
  checkPeriod(reference);
  checkComparable(period, reference);
  return reference;
};

const checkComparable = (period: ReportPeriod, reference: ReportPeriod): void => {
  if (parisLengthOf(reference) !== parisLengthOf(period)) {
    throw new InvalidReportPeriodError(
      'The reference period must span the same number of Paris days (and hours) as the period: ' +
        'November (30 days) compares with September or June, not with October (31 days).',
    );
  }
  if (reference.from < period.to && period.from < reference.to) {
    throw new InvalidReportPeriodError('The reference period must not overlap the period.');
  }
};
