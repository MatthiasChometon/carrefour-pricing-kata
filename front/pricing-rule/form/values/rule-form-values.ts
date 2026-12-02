import { centsToEuroText } from '@/shared/format/money';
import { toParisWallTime } from '@/shared/format/paris-time';
import type { PricingRule } from '../../data/pricing-rule.type';
import type { PricingRuleKind } from '@/shared/pricing-vocabulary/rule-kind';

export type TargetType = 'product' | 'category';

/** A time window row as typed: weekday number and HH:MM bounds, all text. */
export type WindowValues = { isoWeekday: string; startsAt: string; endsAt: string };

/**
 * Everything the rule form posts, as typed (text): what the schema validates and what the form
 * shows again after a refused attempt. Money is in euros and instants on the Paris clock.
 */
export type RuleFormValues = {
  name: string;
  description: string;
  kind: PricingRuleKind;
  percentageOff: string;
  amountOff: string;
  buyQuantity: string;
  getQuantity: string;
  targetType: TargetType;
  productId: string;
  productLabel: string;
  categoryId: string;
  segmentCode: string;
  validFrom: string;
  validUntil: string;
  priority: string;
  stackable: boolean;
  windows: WindowValues[];
};

export const EMPTY_RULE_FORM: RuleFormValues = {
  name: '',
  description: '',
  kind: 'percentage',
  percentageOff: '',
  amountOff: '',
  buyQuantity: '',
  getQuantity: '',
  targetType: 'product',
  productId: '',
  productLabel: '',
  categoryId: '',
  segmentCode: '',
  validFrom: '',
  validUntil: '',
  priority: '0',
  stackable: false,
  windows: [],
};

const KINDS: readonly string[] = ['percentage', 'fixed_amount', 'buy_x_get_y'];

const text = (form: FormData, name: string): string => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};

const texts = (form: FormData, name: string): string[] =>
  form.getAll(name).map((value) => (typeof value === 'string' ? value : ''));

const readWindows = (form: FormData): WindowValues[] => {
  const weekdays = texts(form, 'windowWeekday');
  const starts = texts(form, 'windowStartsAt');
  const ends = texts(form, 'windowEndsAt');
  return weekdays.map((isoWeekday, index) => ({
    isoWeekday,
    startsAt: starts[index] ?? '',
    endsAt: ends[index] ?? '',
  }));
};

/** The posted form, field by field; an unknown kind or target falls back to the default one. */
export const readRuleForm = (form: FormData): RuleFormValues => {
  const kind = text(form, 'kind');
  return {
    name: text(form, 'name'),
    description: text(form, 'description'),
    kind: KINDS.includes(kind) ? (kind as PricingRuleKind) : 'percentage',
    percentageOff: text(form, 'percentageOff'),
    amountOff: text(form, 'amountOff'),
    buyQuantity: text(form, 'buyQuantity'),
    getQuantity: text(form, 'getQuantity'),
    targetType: text(form, 'targetType') === 'category' ? 'category' : 'product',
    productId: text(form, 'productId'),
    productLabel: text(form, 'productLabel'),
    categoryId: text(form, 'categoryId'),
    segmentCode: text(form, 'segmentCode'),
    validFrom: text(form, 'validFrom'),
    validUntil: text(form, 'validUntil'),
    priority: text(form, 'priority'),
    stackable: form.get('stackable') === 'on',
    windows: readWindows(form),
  };
};

const discountValues = (
  rule: PricingRule,
): Pick<RuleFormValues, 'percentageOff' | 'amountOff' | 'buyQuantity' | 'getQuantity'> => {
  const none = { percentageOff: '', amountOff: '', buyQuantity: '', getQuantity: '' };
  switch (rule.kind) {
    case 'percentage':
      return { ...none, percentageOff: String(rule.percentageOff) };
    case 'fixed_amount':
      return { ...none, amountOff: centsToEuroText(rule.amountOffCents) };
    case 'buy_x_get_y':
      return {
        ...none,
        buyQuantity: String(rule.buyQuantity),
        getQuantity: String(rule.getQuantity),
      };
  }
};

/** The form prefilled with a stored rule, for editing it. */
export const ruleToFormValues = (rule: PricingRule, productLabel = ''): RuleFormValues => ({
  name: rule.name,
  description: rule.description ?? '',
  kind: rule.kind,
  ...discountValues(rule),
  targetType: rule.categoryId === null ? 'product' : 'category',
  productId: rule.productId === null ? '' : String(rule.productId),
  productLabel,
  categoryId: rule.categoryId === null ? '' : String(rule.categoryId),
  segmentCode: rule.segmentCode ?? '',
  validFrom: toParisWallTime(new Date(rule.validFrom)),
  validUntil: rule.validUntil === null ? '' : toParisWallTime(new Date(rule.validUntil)),
  priority: String(rule.priority),
  stackable: rule.stackable,
  windows: rule.timeWindows.map((window) => ({
    isoWeekday: String(window.isoWeekday),
    startsAt: window.startsAt,
    endsAt: window.endsAt,
  })),
});
