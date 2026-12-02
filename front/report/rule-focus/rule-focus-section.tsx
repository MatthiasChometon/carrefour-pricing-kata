import { useTranslations } from 'next-intl';
import { ErrorState } from '@/shared/ui/state/error-state';
import type { RuleFocus } from '../report-dashboard.type';
import { RuleTrend } from './rule-trend';
import { RuleUpliftSummary } from './rule-uplift-summary';

/** One rule in focus: its daily trend, then its uplift against the reference period. */
export const RuleFocusSection = ({ focus }: { focus: RuleFocus }): React.JSX.Element => {
  const t = useTranslations('Reports.focus');
  const name = focus.name ?? t('ruleNumber', { id: focus.ruleId });
  return (
    <section aria-labelledby="trend" className="grid gap-4">
      <h2 id="trend" tabIndex={-1} className="text-lg font-semibold outline-none">
        {t('title', { name })}
      </h2>
      <p className="text-muted-foreground text-sm">{t('scope')}</p>
      <RuleTrend daily={focus.daily} name={name} />
      <h3 className="text-base font-semibold">{t('upliftTitle')}</h3>
      {focus.uplift.ok ? (
        <RuleUpliftSummary uplift={focus.uplift.data} />
      ) : (
        <ErrorState
          title={t('upliftErrorTitle')}
          description={t('errorDescription')}
          reference={focus.uplift.problem.correlationId}
        />
      )}
    </section>
  );
};
