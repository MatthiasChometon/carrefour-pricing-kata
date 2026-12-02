import type { Money } from '../money/money.ts';
import type { QuoteLine } from './quote-line.type.ts';

/** The priced lines and their sums, which always add up. */
export type PricedBasket = {
  lines: QuoteLine[];
  baseTotal: Money;
  discount: Money;
  total: Money;
};
