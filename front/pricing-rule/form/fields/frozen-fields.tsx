import { Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { RuleFormValues } from '../values/rule-form-values';

/**
 * The fields an active rule can no longer change (ADR 0012): explained once, and posted unchanged
 * as hidden fields so the save validates the whole rule like the API does.
 */
export const FrozenFields = ({ values }: { values: RuleFormValues }): React.JSX.Element => {
  const t = useTranslations('Rules.form');
  const hidden: [string, string][] = [
    ['kind', values.kind],
    ['percentageOff', values.percentageOff],
    ['amountOff', values.amountOff],
    ['buyQuantity', values.buyQuantity],
    ['getQuantity', values.getQuantity],
    ['targetType', values.targetType],
    ['productId', values.productId],
    ['productLabel', values.productLabel],
    ['categoryId', values.categoryId],
    ['segmentCode', values.segmentCode],
    ['validFrom', values.validFrom],
    ...values.windows.flatMap((window): [string, string][] => [
      ['windowWeekday', window.isoWeekday],
      ['windowStartsAt', window.startsAt],
      ['windowEndsAt', window.endsAt],
    ]),
  ];
  return (
    <div className="bg-muted/50 grid gap-1 rounded-md border p-4 text-sm">
      {hidden.map(([name, value], index) => (
        <input key={`${name}-${String(index)}`} type="hidden" name={name} value={value} />
      ))}
      {values.stackable && <input type="hidden" name="stackable" value="on" />}
      <p className="flex items-center gap-2 font-medium">
        <Lock aria-hidden="true" className="size-4" />
        {t('frozenTitle')}
      </p>
      <p className="text-muted-foreground">{t('frozenDescription')}</p>
    </div>
  );
};
