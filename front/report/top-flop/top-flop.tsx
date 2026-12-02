import { TrendingDown, TrendingUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { RankedRules } from './ranked-rules';
import type { ReportParams } from '../filters/report-params';
import type { TopRules } from '../report.type';
import { useMetricName } from '../format/use-metric-name';

/** The best and the worst rules of the period on one metric, side by side. */
export const TopFlop = ({
  top,
  params,
}: {
  top: TopRules;
  params: ReportParams;
}): React.JSX.Element => {
  const t = useTranslations('Reports.top');
  const metricName = useMetricName()[top.metric];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <RankedRules
        title={t('topTitle', { metric: metricName })}
        icon={<TrendingUp aria-hidden="true" className="size-5" />}
        rules={top.top}
        metric={top.metric}
        params={params}
      />
      <RankedRules
        title={t('flopTitle', { metric: metricName })}
        icon={<TrendingDown aria-hidden="true" className="size-5" />}
        rules={top.flop}
        metric={top.metric}
        params={params}
      />
    </div>
  );
};
