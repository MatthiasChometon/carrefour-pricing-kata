import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { FocusRuleLink } from '../effectiveness/focus-rule-link';
import { NoValue } from '@/shared/ui/state/no-value';
import type { ReportParams } from '../filters/report-params';
import type { ReportMetric, RuleEffectiveness } from '../report.type';
import { useReportFormat } from '../format/use-report-format';

/** A ranked list of rules with their value on the metric, each one able to show its trend. */
export const RankedRules = ({
  title,
  icon,
  rules,
  metric,
  params,
}: {
  title: string;
  icon: React.ReactNode;
  rules: readonly RuleEffectiveness[];
  metric: ReportMetric;
  params: ReportParams;
}): React.JSX.Element => {
  const t = useTranslations('Reports.top');
  const format = useReportFormat();
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h3 className="flex items-center gap-2 text-base">
            {icon}
            {title}
          </h3>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-3">
          {rules.map((rule, index) => (
            <li key={rule.ruleId} className="grid grid-cols-[auto_1fr_auto] items-baseline gap-3">
              <span className="text-muted-foreground text-sm tabular-nums">{index + 1}.</span>
              <span className="grid gap-0.5">
                <span className="text-sm font-medium break-words">{rule.name}</span>
                <FocusRuleLink params={params} ruleId={rule.ruleId} name={rule.name} />
              </span>
              <span className="text-sm font-medium tabular-nums">
                {format.metric(rule, metric) ?? <NoValue label={t('noEligibleSale')} />}
              </span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
};
