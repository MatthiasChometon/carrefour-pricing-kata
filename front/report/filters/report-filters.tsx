import Form from 'next/form';
import { useLocale, useTranslations } from 'next-intl';
import type { CustomerSegment } from '@/shared/catalog/catalog.type';
import { useSegmentName } from '@/shared/catalog/use-segment-name';
import { getPathname, Link } from '@/shared/i18n/navigation';
import { useKindName } from '@/shared/pricing-vocabulary/use-kind-name';
import { PRICING_RULE_KINDS } from '@/shared/pricing-vocabulary/rule-kind';
import { buttonVariants } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { NativeSelect } from '@/shared/ui/native-select';
import { PendingSubmitButton } from '@/shared/ui/pending-submit-button';
import type { ReportParams } from './report-params';
import { REPORT_METRICS } from '../report.type';
import { useMetricName } from '../format/use-metric-name';

/**
 * Period, segment, kind and top/flop metric as a GET form: the dashboard is in the URL, so it can
 * be shared and reloaded. The sort and the rule in focus are kept, the page goes back to 1.
 */
export const ReportFilters = ({
  params,
  segments,
}: {
  params: ReportParams;
  segments: readonly CustomerSegment[];
}): React.JSX.Element => {
  const t = useTranslations('Reports.filters');
  const kindName = useKindName();
  const metricName = useMetricName();
  const segmentName = useSegmentName(segments);
  const locale = useLocale();
  return (
    <Form
      action={getPathname({ href: '/reports', locale })}
      aria-label={t('label')}
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-end"
    >
      <input type="hidden" name="sort" value={params.sort} />
      <input type="hidden" name="order" value={params.order} />
      {params.rule !== undefined && <input type="hidden" name="rule" value={params.rule} />}
      <div className="grid gap-1.5">
        <Label htmlFor="report-from">{t('from')}</Label>
        <Input id="report-from" name="from" type="date" defaultValue={params.from} required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="report-to">{t('to')}</Label>
        <Input id="report-to" name="to" type="date" defaultValue={params.to} required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="report-segment">{t('segment')}</Label>
        <NativeSelect id="report-segment" name="segment" defaultValue={params.segment ?? ''}>
          <option value="">{t('any')}</option>
          {segments.map((segment) => (
            <option key={segment.code} value={segment.code}>
              {segmentName(segment.code)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="report-kind">{t('kind')}</Label>
        <NativeSelect id="report-kind" name="kind" defaultValue={params.kind ?? ''}>
          <option value="">{t('any')}</option>
          {PRICING_RULE_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kindName[kind]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="report-metric">{t('metric')}</Label>
        <NativeSelect id="report-metric" name="metric" defaultValue={params.metric}>
          {REPORT_METRICS.map((metric) => (
            <option key={metric} value={metric}>
              {metricName[metric]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex gap-2">
        <PendingSubmitButton label={t('apply')} pendingLabel={t('applying')} />
        <Link href="/reports" className={buttonVariants({ variant: 'ghost' })}>
          {t('reset')}
        </Link>
      </div>
    </Form>
  );
};
