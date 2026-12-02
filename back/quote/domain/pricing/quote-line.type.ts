import type { Money } from '../money/money.ts';
import type { AppliedRule } from './applied-rule.type.ts';

/** One priced line: `total = baseTotal - discount`, never negative. */
export type QuoteLine = {
  productId: number;
  label: string;
  quantity: number;
  unitPrice: Money;
  baseTotal: Money;
  discount: Money;
  total: Money;
  /** In the order they were applied. */
  appliedRules: AppliedRule[];
};
