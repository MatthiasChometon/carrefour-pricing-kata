import { useTranslations } from 'next-intl';

/** The name of a changed field, as the rule page words it; an unknown one keeps its API name. */
export const useFieldLabel = (): ((field: string) => string) => {
  const t = useTranslations('Rules.history.fields');
  const labels: Record<string, string> = {
    name: t('name'),
    description: t('description'),
    kind: t('kind'),
    percentageOff: t('percentageOff'),
    amountOffCents: t('amountOffCents'),
    buyQuantity: t('buyQuantity'),
    getQuantity: t('getQuantity'),
    productId: t('productId'),
    categoryId: t('categoryId'),
    segmentCode: t('segmentCode'),
    validFrom: t('validFrom'),
    validUntil: t('validUntil'),
    priority: t('priority'),
    stackable: t('stackable'),
    status: t('status'),
    isoWeekday: t('isoWeekday'),
    startsAt: t('startsAt'),
    endsAt: t('endsAt'),
  };
  return (field) => labels[field] ?? field;
};
