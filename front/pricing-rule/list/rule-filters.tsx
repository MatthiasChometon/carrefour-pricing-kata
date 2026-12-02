import Form from 'next/form';
import { useLocale, useTranslations } from 'next-intl';
import type { CustomerSegment } from '@/shared/catalog/catalog.type';
import { useSegmentName } from '@/shared/catalog/use-segment-name';
import { getPathname, Link } from '@/shared/i18n/navigation';
import { buttonVariants } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import { NativeSelect } from '@/shared/ui/native-select';
import { PendingSubmitButton } from '@/shared/ui/pending-submit-button';
import { useKindName } from '@/shared/pricing-vocabulary/use-kind-name';
import { PRICING_RULE_KINDS } from '@/shared/pricing-vocabulary/rule-kind';
import { PRICING_RULE_STATUSES } from '@/shared/pricing-vocabulary/rule-status';
import type { RuleListParams } from './rule-list-params';

/**
 * Status, kind and segment filters as a GET form: applying them changes the URL, so the filtered
 * list can be shared, reloaded and navigated back to. The sort is kept, the page goes back to 1.
 */
export const RuleFilters = ({
  params,
  segments,
}: {
  params: RuleListParams;
  segments: readonly CustomerSegment[];
}): React.JSX.Element => {
  const t = useTranslations('Rules.filters');
  const tStatus = useTranslations('Rules.status');
  const kindName = useKindName();
  const segmentName = useSegmentName(segments);
  const locale = useLocale();
  return (
    <Form
      action={getPathname({ href: '/rules', locale })}
      aria-label={t('label')}
      className="grid gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto] sm:items-end"
    >
      <input type="hidden" name="sort" value={params.sort} />
      <input type="hidden" name="order" value={params.order} />
      <div className="grid gap-1.5">
        <Label htmlFor="filter-status">{t('status')}</Label>
        <NativeSelect id="filter-status" name="status" defaultValue={params.status ?? ''}>
          <option value="">{t('any')}</option>
          {PRICING_RULE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {tStatus(status)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="filter-kind">{t('kind')}</Label>
        <NativeSelect id="filter-kind" name="kind" defaultValue={params.kind ?? ''}>
          <option value="">{t('any')}</option>
          {PRICING_RULE_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kindName[kind]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="filter-segment">{t('segment')}</Label>
        <NativeSelect id="filter-segment" name="segment" defaultValue={params.segment ?? ''}>
          <option value="">{t('any')}</option>
          {segments.map((segment) => (
            <option key={segment.code} value={segment.code}>
              {segmentName(segment.code)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex gap-2">
        <PendingSubmitButton label={t('apply')} pendingLabel={t('applying')} />
        <Link href="/rules" className={buttonVariants({ variant: 'ghost' })}>
          {t('reset')}
        </Link>
      </div>
    </Form>
  );
};
