import type { CandidateRule } from '../domain/candidates/candidate-rule.type.ts';
import type { CandidateSearch } from '../domain/candidates/candidate-search.type.ts';
import type { QuotableProduct } from '../domain/candidates/quotable-product.type.ts';
import type { CandidateRow } from './candidate-row.type.ts';
import { requiredColumn } from './required-column.ts';
import { toQuoteDiscount } from './to-quote-discount.ts';

/**
 * Folds the flat rows (one per product and candidate) into products with their candidates. The
 * query always answers at least one row, which carries `segment_known`.
 */
export const toCandidateSearch = (rows: readonly CandidateRow[]): CandidateSearch => {
  const [first] = rows;
  if (first === undefined) {
    throw new Error('The candidate query returned no row; it always returns the segment row.');
  }
  const products = new Map<string, QuotableProduct>();
  for (const row of rows) {
    if (row.product_id !== null) {
      const product = productFor(products, row.product_id, row);
      if (row.rule_id !== null) {
        product.candidates.push(toCandidateRule(row.rule_id, row));
      }
    }
  }
  return { segmentKnown: first.segment_known, products: [...products.values()] };
};

/** The product already folded for this id, or a new one read from its first row. */
const productFor = (
  products: Map<string, QuotableProduct>,
  productId: string,
  row: CandidateRow,
): QuotableProduct => {
  const known = products.get(productId);
  if (known !== undefined) {
    return known;
  }
  const product: QuotableProduct = {
    id: Number(productId),
    label: requiredColumn(row.label, 'label'),
    unitPriceCents: requiredColumn(row.base_price_cents, 'base_price_cents'),
    candidates: [],
  };
  products.set(productId, product);
  return product;
};

const toCandidateRule = (ruleId: string, row: CandidateRow): CandidateRule => ({
  id: Number(ruleId),
  name: requiredColumn(row.rule_name, 'rule_name'),
  priority: requiredColumn(row.priority, 'priority'),
  stackable: requiredColumn(row.stackable, 'stackable'),
  discount: toQuoteDiscount(row),
});
