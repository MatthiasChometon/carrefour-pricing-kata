import type { Money } from '../money/money.ts';
import type { CandidateRule } from './candidate-rule.type.ts';

/** A product of the basket with its shelf price and every rule that may discount it. */
export type QuotableProduct = {
  id: number;
  label: string;
  unitPrice: Money;
  candidates: CandidateRule[];
};
