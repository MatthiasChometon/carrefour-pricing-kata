import { useFormatter, useTranslations } from 'next-intl';
import type { PricingRule } from '../data/pricing-rule.type';

const DATE_TIME = { dateStyle: 'medium', timeStyle: 'short' } as const;

/** The validity period in Paris time (the time zone of the intl provider). */
export const RuleValidityText = ({ rule }: { rule: PricingRule }): React.JSX.Element => {
  const t = useTranslations('Rules.validity');
  const format = useFormatter();
  const from = format.dateTime(new Date(rule.validFrom), DATE_TIME);
  return (
    <>
      {rule.validUntil === null
        ? t('openEnded', { from })
        : t('range', { from, until: format.dateTime(new Date(rule.validUntil), DATE_TIME) })}
    </>
  );
};
