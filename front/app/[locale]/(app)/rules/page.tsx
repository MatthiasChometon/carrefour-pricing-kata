import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getSession } from '@/shared/session/session';
import { canWriteRules } from '@/pricing-rule/access/can-write-rules';
import { parseRuleListParams } from '@/pricing-rule/list/rule-list-params';
import { RuleListView } from '@/pricing-rule/list/rule-list-view';
import { loadRuleCatalog } from '@/pricing-rule/data/load-rule-catalog';
import { loadRulePage } from '@/pricing-rule/data/rule-data';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('Rules'))('title'),
});

/** The rule list; its filters, sort and page all come from the URL. */
const RulesPage = async ({
  searchParams,
}: PageProps<'/[locale]/rules'>): Promise<React.JSX.Element> => {
  const params = parseRuleListParams(await searchParams);
  const [result, session] = await Promise.all([loadRulePage(params), getSession()]);
  const catalog = await loadRuleCatalog(result.ok ? result.data.items : []);
  return (
    <RuleListView
      result={result}
      params={params}
      canWrite={canWriteRules(session?.role)}
      catalog={catalog}
    />
  );
};

export default RulesPage;
