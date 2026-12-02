import { useTranslations } from 'next-intl';
import type { Category } from '@/shared/catalog/catalog.type';
import type { PricingRule } from '../data/pricing-rule.type';

/** The product or the category a rule targets, by name when it is known. */
export const RuleTargetText = ({
  rule,
  productLabels,
  categories,
}: {
  rule: PricingRule;
  productLabels: Readonly<Record<number, string>>;
  categories: readonly Category[];
}): React.JSX.Element => {
  const t = useTranslations('Rules.target');
  if (rule.productId !== null) {
    const label = productLabels[rule.productId] ?? t('productNumber', { id: rule.productId });
    return <>{t('product', { label })}</>;
  }
  const category = categories.find((candidate) => candidate.id === rule.categoryId);
  return <>{t('category', { label: category?.label ?? String(rule.categoryId) })}</>;
};
