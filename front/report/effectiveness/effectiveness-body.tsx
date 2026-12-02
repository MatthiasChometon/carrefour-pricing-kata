import { useTranslations } from 'next-intl';
import type { ApiResult } from '@/shared/api/api-result';
import { EmptyState } from '@/shared/ui/state/empty-state';
import { ErrorState } from '@/shared/ui/state/error-state';
import { Pagination } from '@/shared/ui/pagination';
import { EffectivenessTable } from './effectiveness-table';
import { reportQuery, type ReportParams } from '../filters/report-params';
import type { EffectivenessPage } from '../report.type';

/** The table and its pages, or the error or the empty period instead. */
export const EffectivenessBody = ({
  effectiveness,
  params,
}: {
  effectiveness: ApiResult<EffectivenessPage>;
  params: ReportParams;
}): React.JSX.Element => {
  const t = useTranslations('Reports.effectiveness');
  if (!effectiveness.ok) {
    return (
      <ErrorState
        title={t('errorTitle')}
        description={t('errorDescription')}
        reference={effectiveness.problem.correlationId}
      />
    );
  }
  const { items, total, pageSize } = effectiveness.data;
  if (items.length === 0) {
    return <EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />;
  }
  return (
    <div className="grid gap-3">
      <p role="status" className="text-muted-foreground text-sm">
        {t('count', { total })}
      </p>
      <EffectivenessTable rules={items} params={params} />
      <Pagination
        page={params.page}
        pageCount={Math.ceil(total / pageSize)}
        hrefOf={(page) => ({ pathname: '/reports', query: reportQuery({ ...params, page }) })}
      />
    </div>
  );
};
