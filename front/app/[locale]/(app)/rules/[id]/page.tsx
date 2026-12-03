import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getSession } from '@/shared/session/session';
import { canWriteRules } from '@/pricing-rule/access/can-write-rules';
import { loadRuleOrNotFound } from '@/pricing-rule/detail/load-rule-or-not-found';
import { RuleDetailView } from '@/pricing-rule/detail/rule-detail-view';
import { RuleLoadError } from '@/pricing-rule/detail/rule-load-error';
import { loadRuleCatalog } from '@/pricing-rule/data/load-rule-catalog';
import { loadRuleHistory } from '@/pricing-rule/data/rule-history-data';
import { parseHistoryPage } from '@/pricing-rule/detail/history/history-page-param';

/** The tab shows the rule's name; the load is shared with the page (React `cache`). */
export const generateMetadata = async ({
  params,
}: PageProps<'/[locale]/rules/[id]'>): Promise<Metadata> => {
  const result = await loadRuleOrNotFound((await params).id);
  return {
    title: result.ok ? result.data.name : (await getTranslations('Rules.detail'))('loadErrorTitle'),
  };
};

/**
 * One rule, with the status actions of a pricing manager and the page of its history the URL asks
 * for.
 */
const RulePage = async ({
  params,
  searchParams,
}: PageProps<'/[locale]/rules/[id]'>): Promise<React.JSX.Element> => {
  const [result, session] = await Promise.all([
    loadRuleOrNotFound((await params).id),
    getSession(),
  ]);
  if (!result.ok) {
    return <RuleLoadError problem={result.problem} />;
  }
  const [catalog, history] = await Promise.all([
    loadRuleCatalog([result.data]),
    loadRuleHistory(result.data.id, parseHistoryPage(await searchParams)),
  ]);
  return (
    <RuleDetailView
      rule={result.data}
      catalog={catalog}
      canWrite={canWriteRules(session?.role)}
      history={history}
    />
  );
};

export default RulePage;
