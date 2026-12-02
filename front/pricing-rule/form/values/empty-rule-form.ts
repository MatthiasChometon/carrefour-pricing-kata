import type { RuleFormValues } from './rule-form-values';

/** A new rule: a percentage on a product, for every segment, priority 0, not stackable. */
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
