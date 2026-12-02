import { InvalidReportPeriodError } from './invalid-report-period.error.ts';
import type { ReportPeriod } from './report-period.type.ts';
import type { RequestedPeriod } from './requested-period.type.ts';
import { checkPeriod } from './resolve-period.ts';

/**
 * The period an uplift is measured against: given in full, or by default the period of the same
 * length just before. It must last as long as the period (revenues of unequal lengths do not
 * compare) and must not overlap it.
 */
export const resolveReference = (
  period: ReportPeriod,
  { from, to }: RequestedPeriod,
): ReportPeriod => {
  if (from === undefined && to === undefined) {
    const length = period.to.getTime() - period.from.getTime();
    return { from: new Date(period.from.getTime() - length), to: period.from };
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
  if (lengthOf(reference) !== lengthOf(period)) {
    throw new InvalidReportPeriodError('The reference period must last as long as the period.');
  }
  if (reference.from < period.to && period.from < reference.to) {
    throw new InvalidReportPeriodError('The reference period must not overlap the period.');
  }
};

const lengthOf = (period: ReportPeriod): number => period.to.getTime() - period.from.getTime();
