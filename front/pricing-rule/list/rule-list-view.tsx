import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/shared/i18n/navigation';
import type { ApiResult } from '@/shared/api/api-result';
import { buttonVariants } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/state/empty-state';
import { ErrorState } from '@/shared/ui/state/error-state';
import { Pagination } from '@/shared/ui/pagination';
import type { RuleCatalog } from '../display/rule-catalog.type';
import type { PricingRulePage } from '../data/pricing-rule.type';
import { RuleFilters } from './rule-filters';
import { ruleListQuery, type RuleListParams } from './rule-list-params';
import { RuleTable } from './rule-table';
import { PageMain } from '@/shared/ui/page/page-main';

type Props = {
  result: ApiResult<PricingRulePage>;
  params: RuleListParams;
  canWrite: boolean;
  catalog: RuleCatalog;
};

const isFiltered = (params: RuleListParams): boolean =>
  params.status !== undefined ||
  params.kind !== undefined ||
  params.segment !== undefined ||
  params.page > 1;

/** The rules page body: header, filters, then the error, the empty list or the table. */
export const RuleListView = ({ result, params, canWrite, catalog }: Props): React.JSX.Element => {
  const t = useTranslations('Rules');
  return (
    <PageMain width="wide" className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground text-sm">{t('description')}</p>
        </div>
        {canWrite && (
          <Link href="/rules/new" className={buttonVariants()}>
            <Plus aria-hidden="true" />
            {t('newRule')}
          </Link>
        )}
      </div>
      <RuleFilters
        key={JSON.stringify(ruleListQuery(params))}
        params={params}
        segments={catalog.segments}
      />
      <RuleListBody result={result} params={params} canWrite={canWrite} catalog={catalog} />
    </PageMain>
  );
};

const RuleListBody = ({ result, params, canWrite, catalog }: Props): React.JSX.Element => {
  const t = useTranslations('Rules');
  if (!result.ok) {
    return (
      <ErrorState
        title={t('loadError.title')}
        description={t('loadError.description')}
        reference={result.problem.correlationId}
      />
    );
  }
  const { items, total, pageSize } = result.data;
  if (items.length === 0) {
    return isFiltered(params) ? (
      <EmptyState title={t('empty.filteredTitle')} description={t('empty.filteredDescription')} />
    ) : (
      <EmptyState
        title={t('empty.title')}
        description={canWrite ? t('empty.managerDescription') : t('empty.analystDescription')}
      >
        {canWrite && (
          <Link href="/rules/new" className={buttonVariants({ variant: 'outline' })}>
            <Plus aria-hidden="true" />
            {t('newRule')}
          </Link>
        )}
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-4">
      <p role="status" className="text-muted-foreground text-sm">
        {t('count', { total })}
      </p>
      <RuleTable rules={items} params={params} catalog={catalog} />
      <Pagination
        page={params.page}
        pageCount={Math.ceil(total / pageSize)}
        hrefOf={(page) => ({ pathname: '/rules', query: ruleListQuery({ ...params, page }) })}
      />
    </div>
  );
};
