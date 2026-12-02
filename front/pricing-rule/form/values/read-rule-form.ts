import { formChecked, formText, formTexts } from '@/shared/form/form-data';
import { isPricingRuleKind } from '@/shared/pricing-vocabulary/rule-kind';
import type { RuleFormValues, WindowValues } from './rule-form-values';

const readWindows = (form: FormData): WindowValues[] => {
  const weekdays = formTexts(form, 'windowWeekday');
  const starts = formTexts(form, 'windowStartsAt');
  const ends = formTexts(form, 'windowEndsAt');
  return weekdays.map((isoWeekday, index) => ({
    isoWeekday,
    startsAt: starts[index] ?? '',
    endsAt: ends[index] ?? '',
  }));
};

/** The posted form, field by field; an unknown kind or target falls back to the default one. */
export const readRuleForm = (form: FormData): RuleFormValues => {
  const kind = formText(form, 'kind');
  return {
    name: formText(form, 'name'),
    description: formText(form, 'description'),
    kind: isPricingRuleKind(kind) ? kind : 'percentage',
    percentageOff: formText(form, 'percentageOff'),
    amountOff: formText(form, 'amountOff'),
    buyQuantity: formText(form, 'buyQuantity'),
    getQuantity: formText(form, 'getQuantity'),
    targetType: formText(form, 'targetType') === 'category' ? 'category' : 'product',
    productId: formText(form, 'productId'),
    productLabel: formText(form, 'productLabel'),
    categoryId: formText(form, 'categoryId'),
    segmentCode: formText(form, 'segmentCode'),
    validFrom: formText(form, 'validFrom'),
    validUntil: formText(form, 'validUntil'),
    priority: formText(form, 'priority'),
    stackable: formChecked(form, 'stackable'),
    windows: readWindows(form),
  };
};
