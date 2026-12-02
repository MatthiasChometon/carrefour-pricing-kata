import type { CandidateRule } from '../domain/candidate-rule.type.ts';
import type { CandidateSearch } from '../domain/candidate-search.type.ts';
import type { QuotableProduct } from '../domain/quotable-product.type.ts';
import type { QuoteDiscount } from '../domain/quote-discount.type.ts';
import type { CandidateRow } from './candidate-row.type.ts';

/** Folds the flat rows (one per product and candidate) into products with their candidates. */
export const toCandidateSearch = (rows: readonly CandidateRow[]): CandidateSearch => {
  const products = new Map<number, QuotableProduct>();
  for (const row of rows) {
    if (row.product_id !== null) {
      const product = products.get(Number(row.product_id)) ?? addProduct(products, row);
      if (row.rule_id !== null) {
        product.candidates.push(toCandidateRule(row));
      }
    }
  }
  return { segmentKnown: rows[0]?.segment_known ?? false, products: [...products.values()] };
};

const addProduct = (products: Map<number, QuotableProduct>, row: CandidateRow): QuotableProduct => {
  const product: QuotableProduct = {
    id: Number(row.product_id),
    label: row.label ?? '',
    unitPriceCents: row.base_price_cents ?? 0,
    candidates: [],
  };
  products.set(product.id, product);
  return product;
};

const toCandidateRule = (row: CandidateRow): CandidateRule => ({
  id: Number(row.rule_id),
  name: row.rule_name ?? '',
  priority: row.priority ?? 0,
  stackable: row.stackable ?? false,
  discount: toDiscount(row),
});

/** The table's check constraints guarantee the fields of each kind are set. */
const toDiscount = (row: CandidateRow): QuoteDiscount => {
  switch (row.kind) {
    case 'percentage':
      return { kind: 'percentage', basisPoints: Number(row.basis_points) };
    case 'fixed_amount':
      return { kind: 'fixed_amount', amountOffCents: Number(row.amount_off_cents) };
    default:
      return {
        kind: 'buy_x_get_y',
        buyQuantity: Number(row.buy_quantity),
        getQuantity: Number(row.get_quantity),
      };
  }
};
