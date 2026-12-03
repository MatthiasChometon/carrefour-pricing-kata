import { ArrowLeft } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useSegmentName } from '@/shared/catalog/use-segment-name';
import { Link } from '@/shared/i18n/navigation';
import { Card, CardContent } from '@/shared/ui/card';
import type { RuleCatalog } from '../display/rule-catalog.type';
import { RuleDiscountText } from '../display/rule-discount-text';
import { RuleTargetText } from '../display/rule-target-text';
import { TimeWindowsTable } from '../display/time-windows-table';
import type { ApiResult } from '@/shared/api/api-result';
import type { PricingRuleDetail, RuleHistoryPage } from '../data/pricing-rule.type';
import { RuleStatusPanel } from '../status/rule-status-panel';
import { PageMain } from '@/shared/ui/page/page-main';
import { RuleHistorySection } from './history/rule-history-section';
import { RuleShadowingAlert } from './shadowing/rule-shadowing-alert';

const DATE_TIME = { dateStyle: 'full', timeStyle: 'short' } as const;

/**
 * Everything a rule says, in words, with the status actions a pricing manager may take, the active
 * rules that can keep it off a line, and who changed it.
 */
export const RuleDetailView = ({
  rule,
  catalog,
  canWrite,
  history,
}: {
  rule: PricingRuleDetail;
  catalog: RuleCatalog;
  canWrite: boolean;
  history: ApiResult<RuleHistoryPage>;
}): React.JSX.Element => {
  const t = useTranslations('Rules.detail');
  const tSegment = useTranslations('Segments');
  const format = useFormatter();
  const segmentName = useSegmentName(catalog.segments);
  const facts: [string, React.ReactNode][] = [
    [t('discount'), <RuleDiscountText key="discount" rule={rule} />],
    [
      t('target'),
      <RuleTargetText
        key="target"
        rule={rule}
        productLabels={catalog.productLabels}
        categories={catalog.categories}
      />,
    ],
    [t('segment'), rule.segmentCode === null ? tSegment('all') : segmentName(rule.segmentCode)],
    [t('validFrom'), format.dateTime(new Date(rule.validFrom), DATE_TIME)],
    [
      t('validUntil'),
      rule.validUntil === null ? t('noEnd') : format.dateTime(new Date(rule.validUntil), DATE_TIME),
    ],
    [t('priority'), rule.priority],
    [t('stackable'), rule.stackable ? t('stackableYes') : t('stackableNo')],
    [t('updatedAt'), format.dateTime(new Date(rule.updatedAt), DATE_TIME)],
  ];
  return (
    <PageMain width="detail" className="grid gap-6">
      <Link
        href="/rules"
        className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1 text-sm"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t('back')}
      </Link>
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight break-words">{rule.name}</h1>
        <p className="text-muted-foreground text-sm">{t('version', { version: rule.version })}</p>
      </div>
      <RuleStatusPanel
        id={rule.id}
        version={rule.version}
        status={rule.status}
        canWrite={canWrite}
      />
      <RuleShadowingAlert shadowing={rule.shadowing} />
      <Card>
        <CardContent className="grid gap-6">
          <section className="grid gap-1">
            <h2 className="font-medium">{t('description')}</h2>
            <p className="text-sm break-words whitespace-pre-line">
              {rule.description ?? t('noDescription')}
            </p>
          </section>
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[max-content_1fr]">
            {facts.map(([term, value]) => (
              <div key={term} className="grid gap-0.5 sm:contents">
                <dt className="text-muted-foreground">{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <section className="grid gap-2">
            <h2 className="font-medium">{t('windows')}</h2>
            <TimeWindowsTable windows={rule.timeWindows} />
          </section>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <RuleHistorySection ruleId={rule.id} history={history} segments={catalog.segments} />
        </CardContent>
      </Card>
    </PageMain>
  );
};
