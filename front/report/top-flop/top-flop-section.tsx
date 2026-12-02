import { useTranslations } from 'next-intl';
import type { ApiResult } from '@/shared/api/api-result';
import { EmptyState } from '@/shared/ui/state/empty-state';
import { ErrorState } from '@/shared/ui/state/error-state';
import type { ReportParams } from '../filters/report-params';
import type { TopRules } from '../report.type';
import { TopFlop } from './top-flop';

/** The best and worst rules of the period, or why they cannot be shown. */
export const TopFlopSection = ({
  top,
  params,
}: {
  top: ApiResult<TopRules>;
  params: ReportParams;
}): React.JSX.Element => {
  const t = useTranslations('Reports.top');
  return (
    <section aria-labelledby="top-flop" className="grid gap-3">
      <h2 id="top-flop" className="text-lg font-semibold">
        {t('title')}
      </h2>
      <p className="text-muted-foreground text-sm">{t('scope')}</p>
      {!top.ok ? (
        <ErrorState
          title={t('errorTitle')}
          description={t('errorDescription')}
          reference={top.problem.correlationId}
        />
      ) : top.data.top.length === 0 ? (
        <EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />
      ) : (
        <TopFlop top={top.data} params={params} />
      )}
    </section>
  );
};
