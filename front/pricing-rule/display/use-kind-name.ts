import { useTranslations } from 'next-intl';
import type { PricingRuleKind } from '../pricing-rule.type';

/** The translated names of the discount kinds. */
export const useKindName = (): Record<PricingRuleKind, string> => {
  const t = useTranslations('Rules.kind');
  return {
    percentage: t('percentage'),
    fixed_amount: t('fixed_amount'),
    buy_x_get_y: t('buy_x_get_y'),
  };
};
