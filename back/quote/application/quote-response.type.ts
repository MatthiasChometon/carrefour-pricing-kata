import type { QuoteDiscountKind } from '../domain/discount/quote-discount-kind.ts';

/** An applied rule as the API shows it (documented by AppliedRuleResponseDto). */
export type AppliedRuleResponse = {
  id: number;
  name: string;
  kind: QuoteDiscountKind;
  discountCents: number;
};

/** A priced line as the API shows it (documented by QuoteLineResponseDto): amounts in cents. */
export type QuoteLineResponse = {
  productId: number;
  label: string;
  quantity: number;
  unitPriceCents: number;
  baseTotalCents: number;
  discountCents: number;
  totalCents: number;
  appliedRules: AppliedRuleResponse[];
};

/** A quote as the API shows it (documented by QuoteResponseDto): the instant as an ISO string. */
export type QuoteResponse = {
  lines: QuoteLineResponse[];
  baseTotalCents: number;
  discountCents: number;
  totalCents: number;
  segmentCode: string;
  at: string;
};
