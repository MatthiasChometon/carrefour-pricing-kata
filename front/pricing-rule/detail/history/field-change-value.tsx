import { useFormatter, useTranslations } from 'next-intl';
import { useSegmentName } from '@/shared/catalog/use-segment-name';
import { centsToEuros, EUROS_FORMAT } from '@/shared/format/money';
import { dateOfIsoWeekday, WEEKDAY_FORMAT } from '@/shared/format/weekday';
import { NoValue } from '@/shared/ui/state/no-value';
import type { FieldChange } from '../../data/pricing-rule.type';
import type { RuleCatalog } from '../../display/rule-catalog.type';

type Value = FieldChange['from'];

const DATE_TIME = { dateStyle: 'medium', timeStyle: 'short' } as const;

/**
 * One value of a changed field, in the words and units the rule page uses (Paris time). A product
 * or a category is named when the catalogue knows it, by its number otherwise.
 */
export const FieldChangeValue = ({
  field,
  value,
  catalog,
}: {
  field: string;
  value: Value;
  catalog: RuleCatalog;
}): React.JSX.Element => {
  const t = useTranslations('Rules');
  const tSegment = useTranslations('Segments');
  const format = useFormatter();
  const tTarget = useTranslations('Rules.target');
  const segmentName = useSegmentName(catalog.segments);
  const words: Record<string, string> = {
    draft: t('status.draft'),
    active: t('status.active'),
    archived: t('status.archived'),
    percentage: t('kind.percentage'),
    fixed_amount: t('kind.fixed_amount'),
    buy_x_get_y: t('kind.buy_x_get_y'),
  };
  if (field === 'segmentCode') {
    return <>{value === null ? tSegment('all') : segmentName(String(value))}</>;
  }
  if (field === 'validUntil' && value === null) {
    return <>{t('detail.noEnd')}</>;
  }
  if (value === null) {
    return <NoValue label={t('history.noValue')} />;
  }
  if (typeof value === 'boolean') {
    return <>{value ? t('history.yes') : t('history.no')}</>;
  }
  if ((field === 'validFrom' || field === 'validUntil') && typeof value === 'string') {
    return <>{format.dateTime(new Date(value), DATE_TIME)}</>;
  }
  if (field === 'amountOffCents' && typeof value === 'number') {
    return <>{format.number(centsToEuros(value), EUROS_FORMAT)}</>;
  }
  if (field === 'percentageOff' && typeof value === 'number') {
    return <>{format.number(value / 100, { style: 'percent', maximumFractionDigits: 2 })}</>;
  }
  if (field === 'isoWeekday' && typeof value === 'number') {
    return <>{format.dateTime(dateOfIsoWeekday(value), WEEKDAY_FORMAT)}</>;
  }
  if (field === 'productId' && typeof value === 'number') {
    return <>{catalog.productLabels[value] ?? tTarget('productNumber', { id: value })}</>;
  }
  if (field === 'categoryId' && typeof value === 'number') {
    const category = catalog.categories.find((candidate) => candidate.id === value);
    return <>{category?.label ?? String(value)}</>;
  }
  if (field === 'status' || field === 'kind') {
    return <>{words[String(value)] ?? String(value)}</>;
  }
  return <>{String(value)}</>;
};
