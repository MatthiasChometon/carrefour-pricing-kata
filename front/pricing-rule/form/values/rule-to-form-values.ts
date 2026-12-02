import { centsToEuroText } from '@/shared/format/money';
import { toParisWallTime } from '@/shared/format/paris-time';
import type { PricingRule } from '../../data/pricing-rule.type';
import type { RuleFormValues } from './rule-form-values';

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
