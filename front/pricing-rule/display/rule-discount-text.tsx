import { useFormatter, useTranslations } from 'next-intl';
import { centsToEuros, EUROS_FORMAT } from '@/shared/format/money';
import type { PricingRule } from '../data/pricing-rule.type';

/** What the rule takes off, in words: "10 % off", "€1.50 off each", "buy 2, get 1 free". */
export const RuleDiscountText = ({ rule }: { rule: PricingRule }): React.JSX.Element => {
  const t = useTranslations('Rules.discount');
  const format = useFormatter();
  switch (rule.kind) {
    case 'percentage':
      return (
        <>
          {t('percentage', {
            value: format.number(rule.percentageOff / 100, {
              style: 'percent',
              maximumFractionDigits: 2,
            }),
          })}
        </>
      );
    case 'fixed_amount':
      return (
        <>
          {t('fixedAmount', {
            amount: format.number(centsToEuros(rule.amountOffCents), EUROS_FORMAT),
          })}
        </>
      );
    case 'buy_x_get_y':
      return <>{t('buyXGetY', { buy: rule.buyQuantity, get: rule.getQuantity })}</>;
  }
};
