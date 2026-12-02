import { useTranslations } from 'next-intl';
import type { CustomerSegment } from '@/shared/catalog/catalog.type';
import { EffectivenessSection } from './effectiveness/effectiveness-section';
import type { RefreshOutcome } from './refresh/refresh-outcome';
import type { ReportDashboard } from './report-dashboard.type';
import { ReportFilters } from './filters/report-filters';
import { ReportFreshness } from './refresh/report-freshness';
import { reportQuery, type ReportParams } from './filters/report-params';
import { RuleFocusSection } from './rule-focus/rule-focus-section';
import { TopFlopSection } from './top-flop/top-flop-section';
import { useReportFormat } from './format/use-report-format';
import { PageMain } from '@/shared/ui/page/page-main';

type Props = {
  dashboard: ReportDashboard;
  params: ReportParams;
  segments: readonly CustomerSegment[];
  /** The refresh action, for a pricing manager only. */
  refresh: (() => Promise<RefreshOutcome>) | undefined;
};

/** The US2 dashboard: filters, top/flop, effectiveness table, then the rule in focus. */
export const ReportsView = ({ dashboard, params, segments, refresh }: Props): React.JSX.Element => {
  const t = useTranslations('Reports');
  const format = useReportFormat();
  const refreshedAt = dashboard.focus?.daily.ok
    ? dashboard.focus.daily.data.refreshedAt
    : undefined;
  return (
    <PageMain width="wide" className="grid gap-8">
      <div className="grid gap-3">
        <div className="grid gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground max-w-prose text-sm">
            {t('period', { from: format.day(params.from), to: format.day(params.to) })}
          </p>
        </div>
        <ReportFreshness refreshedAt={refreshedAt} refresh={refresh} />
      </div>
      {params.periodReset && (
        <p role="status" className="rounded-md border px-3 py-2 text-sm">
          {t('periodReset')}
        </p>
      )}
      <ReportFilters
        key={JSON.stringify(reportQuery(params))}
        params={params}
        segments={segments}
      />
      <TopFlopSection top={dashboard.top} params={params} />
      <EffectivenessSection effectiveness={dashboard.effectiveness} params={params} />
      {dashboard.focus !== undefined && <RuleFocusSection focus={dashboard.focus} />}
    </PageMain>
  );
};
