import type { QuoteDiscountKind } from '../domain/line-pricing/quote-discount.type.ts';

/**
 * One row of the candidate query: a product with one of its candidate rules, or with none (rule
 * columns null). node-postgres returns bigint as strings. A row with no product at all only
 * carries `segment_known` (every requested product is unknown).
 */
export type CandidateRow = {
  segment_known: boolean;
  product_id: string | null;
  label: string | null;
  base_price_cents: number | null;
  rule_id: string | null;
  rule_name: string | null;
  kind: QuoteDiscountKind | null;
  basis_points: number | null;
  amount_off_cents: number | null;
  buy_quantity: number | null;
  get_quantity: number | null;
  priority: number | null;
  stackable: boolean | null;
};
