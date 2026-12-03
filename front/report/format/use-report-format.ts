import { useFormatter } from 'next-intl';
import { centsToEuros, EUROS_FORMAT } from '@/shared/format/money';
import { parisDayStart } from '@/shared/format/paris-time';
import type { ReportMetric, RuleEffectiveness } from '../report.type';

export type ReportFormat = {
  euros: (cents: number) => string;
  count: (value: number) => string;
  /** A rate (0.2911) as a percentage; undefined when there is none. */
  rate: (value: number | null) => string | undefined;
  /** A signed rate (+12.5 %, −3 %), for an uplift. */
  signedRate: (value: number) => string;
  /** A `YYYY-MM-DD` Paris day, in words. */
  day: (day: string, style?: 'short' | 'medium') => string;
  instant: (iso: string) => string;
  metric: (rule: RuleEffectiveness, metric: ReportMetric) => string | undefined;
};

/** Money, counts, rates and days of the reports, in the page locale and Paris time. */
export const useReportFormat = (): ReportFormat => {
  const format = useFormatter();
  const euros = (cents: number): string => format.number(centsToEuros(cents), EUROS_FORMAT);
  const count = (value: number): string => format.number(value);
  const rate = (value: number | null): string | undefined =>
    value === null
      ? undefined
      : format.number(value, { style: 'percent', maximumFractionDigits: 2 });
  const day = (text: string, style: 'short' | 'medium' = 'medium'): string => {
    const start = parisDayStart(text);
    if (start === undefined) {
      return text;
    }
    return style === 'short'
      ? format.dateTime(start, { day: 'numeric', month: 'short' })
      : format.dateTime(start, { dateStyle: 'medium' });
  };
  return {
    euros,
    count,
    rate,
    signedRate: (value) =>
      format.number(value, {
        style: 'percent',
        maximumFractionDigits: 2,
        signDisplay: 'exceptZero',
      }),
    day,
    instant: (iso) => format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short' }),
    metric: (rule, metric) => {
      switch (metric) {
        case 'revenue':
          return euros(rule.revenueCents);
        case 'attributedRevenue':
          return euros(rule.attributedRevenueCents);
        case 'discount':
          return euros(rule.discountCents);
        case 'units':
          return count(rule.units);
        case 'usage':
          return rate(rule.usageRate);
      }
    },
  };
};
