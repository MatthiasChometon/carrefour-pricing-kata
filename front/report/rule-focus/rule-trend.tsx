import { useTranslations } from 'next-intl';
import type { ApiResult } from '@/shared/api/api-result';
import { EmptyState } from '@/shared/ui/state/empty-state';
import { ErrorState } from '@/shared/ui/state/error-state';
import type { RuleDailyStats } from '../report.type';
import { RuleTrendChart } from './rule-trend-chart';
import { RuleTrendTable } from './rule-trend-table';

/** The daily trend of a rule: its chart and data table, or why there is none. */
export const RuleTrend = ({
  daily,
  name,
}: {
  daily: ApiResult<RuleDailyStats>;
  name: string;
}): React.JSX.Element => {
  const t = useTranslations('Reports.focus');
  if (!daily.ok) {
    return daily.problem.status === 404 ? (
      <EmptyState title={t('notFoundTitle')} description={t('notFoundDescription')} />
    ) : (
      <ErrorState
        title={t('trendErrorTitle')}
        description={t('errorDescription')}
        reference={daily.problem.correlationId}
      />
    );
  }
  const { days } = daily.data;
  if (!days.some((day) => day.lines > 0)) {
    return <EmptyState title={t('noSalesTitle')} description={t('noSalesDescription')} />;
  }
  const chartTitle = t('chartTitle', { name });
  return (
    <figure className="grid gap-3">
      <figcaption className="text-muted-foreground text-sm">{chartTitle}</figcaption>
      <RuleTrendChart days={days} title={chartTitle} />
      <RuleTrendTable days={days} caption={chartTitle} />
    </figure>
  );
};
