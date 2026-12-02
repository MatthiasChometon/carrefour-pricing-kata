import type { CandidateRule } from '../domain/candidates/candidate-rule.type.ts';
import type { QuotableProduct } from '../domain/candidates/quotable-product.type.ts';
import { BuyXGetYQuoteDiscount } from '../domain/discount/buy-x-get-y-quote-discount.ts';
import { FixedAmountQuoteDiscount } from '../domain/discount/fixed-amount-quote-discount.ts';
import { PercentageQuoteDiscount } from '../domain/discount/percentage-quote-discount.ts';
import type { QuoteDiscount } from '../domain/discount/quote-discount.ts';
import { Money } from '../domain/money/money.ts';

export const percentage = (basisPoints: number): QuoteDiscount =>
  new PercentageQuoteDiscount(basisPoints);

export const fixedAmount = (amountOffCents: number): QuoteDiscount =>
  new FixedAmountQuoteDiscount(Money.ofCents(amountOffCents));

export const buyXGetY = (buyQuantity: number, getQuantity: number): QuoteDiscount =>
  new BuyXGetYQuoteDiscount(buyQuantity, getQuantity);

/** A stackable 10 % rule of priority 100, unless told otherwise. */
export const buildCandidate = (overrides: Partial<CandidateRule> = {}): CandidateRule => ({
  id: 1,
  name: `Rule ${String(overrides.id ?? 1)}`,
  priority: 100,
  stackable: true,
  discount: percentage(1000),
  ...overrides,
});

/** A 2.50 EUR product with no candidate rule, unless told otherwise. */
export const buildQuotableProduct = (
  overrides: Partial<QuotableProduct> = {},
): QuotableProduct => ({
  id: 1,
  label: 'Espresso coffee 250 g',
  unitPrice: Money.ofCents(250),
  candidates: [],
  ...overrides,
});
