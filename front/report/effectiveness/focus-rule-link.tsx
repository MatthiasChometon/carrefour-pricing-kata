import { useTranslations } from 'next-intl';
import { Link } from '@/shared/i18n/navigation';
import { reportQuery, type ReportParams } from '../filters/report-params';

/**
 * A link that keeps the dashboard as it is and shows the daily trend of one rule. Its accessible
 * name starts with its visible words (WCAG 2.5.3 Label in Name) and adds the rule's name.
 */
export const FocusRuleLink = ({
  params,
  ruleId,
  name,
}: {
  params: ReportParams;
  ruleId: number;
  name: string;
}): React.JSX.Element => {
  const t = useTranslations('Reports.focus');
  const focused = params.rule === ruleId;
  return (
    <Link
      href={{
        pathname: '/reports',
        query: reportQuery({ ...params, rule: ruleId }),
        hash: 'trend',
      }}
      scroll={false}
      aria-label={focused ? t('shownOf', { name }) : t('showTrendOf', { name })}
      {...(focused ? { 'aria-current': 'true' as const } : {})}
      className="text-primary text-sm underline-offset-4 hover:underline"
    >
      {focused ? t('shown') : t('showTrend')}
    </Link>
  );
};
