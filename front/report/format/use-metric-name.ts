import { useTranslations } from 'next-intl';
import type { ReportMetric } from '../report.type';

/** The translated names of the report metrics. */
export const useMetricName = (): Record<ReportMetric, string> => {
  const t = useTranslations('Reports.metrics');
  return {
    revenue: t('revenue'),
    discount: t('discount'),
    units: t('units'),
    usage: t('usage'),
  };
};
