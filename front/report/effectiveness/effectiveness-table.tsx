import { useTranslations } from 'next-intl';
import { Link } from '@/shared/i18n/navigation';
import { RuleStatusBadge } from '@/shared/pricing-vocabulary/rule-status-badge';
import { useKindName } from '@/shared/pricing-vocabulary/use-kind-name';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { FocusRuleLink } from './focus-rule-link';
import { NoValue } from '@/shared/ui/state/no-value';
import type { ReportParams } from '../filters/report-params';
import { ReportSortHeader } from './report-sort-header';
import type { RuleEffectiveness } from '../report.type';
import { useMetricName } from '../format/use-metric-name';
import { useReportFormat } from '../format/use-report-format';

/** One row per rule of the period: what it sold, what it gave and how often it was used. */
export const EffectivenessTable = ({
  rules,
  params,
}: {
  rules: readonly RuleEffectiveness[];
  params: ReportParams;
}): React.JSX.Element => {
  const t = useTranslations('Reports.effectiveness');
  const metricName = useMetricName();
  const kindName = useKindName();
  const format = useReportFormat();
  return (
    <Table aria-describedby="effectiveness-revenues">
      <TableCaption className="sr-only">{t('caption')}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{t('columns.rule')}</TableHead>
          <TableHead>{t('columns.status')}</TableHead>
          <ReportSortHeader params={params} sort="revenue">
            {metricName.revenue}
          </ReportSortHeader>
          <ReportSortHeader params={params} sort="attributedRevenue">
            {metricName.attributedRevenue}
          </ReportSortHeader>
          <ReportSortHeader params={params} sort="discount">
            {metricName.discount}
          </ReportSortHeader>
          <ReportSortHeader params={params} sort="units">
            {metricName.units}
          </ReportSortHeader>
          <TableHead className="text-right">{t('columns.sales')}</TableHead>
          <TableHead className="text-right">{t('columns.averageBasket')}</TableHead>
          <ReportSortHeader params={params} sort="usage">
            {metricName.usage}
          </ReportSortHeader>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rules.map((rule) => (
          <TableRow key={rule.ruleId}>
            <TableCell className="min-w-48 whitespace-normal">
              <div className="grid gap-0.5">
                <Link
                  href={`/rules/${String(rule.ruleId)}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {rule.name}
                </Link>
                <span className="text-muted-foreground text-xs">{kindName[rule.kind]}</span>
                <FocusRuleLink params={params} ruleId={rule.ruleId} name={rule.name} />
              </div>
            </TableCell>
            <TableCell>
              <RuleStatusBadge status={rule.status} />
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {format.euros(rule.revenueCents)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {format.euros(rule.attributedRevenueCents)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {format.euros(rule.discountCents)}
            </TableCell>
            <TableCell className="text-right tabular-nums">{format.count(rule.units)}</TableCell>
            <TableCell className="text-right tabular-nums">{format.count(rule.sales)}</TableCell>
            <TableCell className="text-right tabular-nums">
              {rule.averageBasketCents === null ? (
                <NoValue label={t('noSale')} />
              ) : (
                format.euros(rule.averageBasketCents)
              )}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {format.rate(rule.usageRate) ?? <NoValue label={t('noEligibleSale')} />}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
