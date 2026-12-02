import type { CandidateRule } from '../domain/candidates/candidate-rule.type.ts';
import type { QuotableProduct } from '../domain/candidates/quotable-product.type.ts';
import type { QuoteDiscount } from '../domain/line-pricing/quote-discount.type.ts';

export const percentage = (basisPoints: number): QuoteDiscount => ({
  kind: 'percentage',
  basisPoints,
});

export const fixedAmount = (amountOffCents: number): QuoteDiscount => ({
  kind: 'fixed_amount',
  amountOffCents,
});

export const buyXGetY = (buyQuantity: number, getQuantity: number): QuoteDiscount => ({
  kind: 'buy_x_get_y',
  buyQuantity,
  getQuantity,
});

/** A stackable 10 % rule of priority 100, unless told otherwise. */
export const buildCandidate = (overrides: Partial<CandidateRule> = {}): CandidateRule => ({
  id: 1,
  name: `Rule ${String(overrides.id ?? 1)}`,
  priority: 100,
  stackable: true,
  discount: percentage(1000),
  ...overrides,
});

/** A 2.50 € product with no candidate rule, unless told otherwise. */
export const buildQuotableProduct = (
  overrides: Partial<QuotableProduct> = {},
): QuotableProduct => ({
  id: 1,
  label: 'Espresso coffee 250 g',
  unitPriceCents: 250,
  candidates: [],
  ...overrides,
});
