import { useTranslations } from 'next-intl';
import { RefreshButton } from './refresh-button';
import type { RefreshOutcome } from './refresh-outcome';
import { useReportFormat } from '../format/use-report-format';

/**
 * How fresh the daily statistics are, and for a pricing manager the button that refreshes them.
 * The trend reads them; the table and top/flop also count today's sales live.
 */
export const ReportFreshness = ({
  refreshedAt,
  refresh,
}: {
  refreshedAt: string | undefined;
  refresh: (() => Promise<RefreshOutcome>) | undefined;
}): React.JSX.Element => {
  const t = useTranslations('Reports.freshness');
  const format = useReportFormat();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-muted-foreground text-sm">
        {refreshedAt === undefined
          ? t('unknown')
          : t('refreshedAt', { at: format.instant(refreshedAt) })}
      </p>
      {refresh !== undefined && <RefreshButton refresh={refresh} />}
    </div>
  );
};
