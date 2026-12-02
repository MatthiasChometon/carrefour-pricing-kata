import type { QuoteDiscount } from '../domain/line-pricing/quote-discount.type.ts';
import type { CandidateRow } from './candidate-row.type.ts';
import { requiredColumn } from './required-column.ts';

/** The discount of a candidate row; the table's check constraints set the fields of each kind. */
export const toQuoteDiscount = (row: CandidateRow): QuoteDiscount => {
  const kind = requiredColumn(row.kind, 'kind');
  switch (kind) {
    case 'percentage':
      return { kind, basisPoints: requiredColumn(row.basis_points, 'basis_points') };
    case 'fixed_amount':
      return { kind, amountOffCents: requiredColumn(row.amount_off_cents, 'amount_off_cents') };
    case 'buy_x_get_y':
      return {
        kind,
        buyQuantity: requiredColumn(row.buy_quantity, 'buy_quantity'),
        getQuantity: requiredColumn(row.get_quantity, 'get_quantity'),
      };
    default:
      return unknownKind(kind);
  }
};

const unknownKind = (kind: never): never => {
  throw new Error(`Unknown pricing rule kind "${String(kind)}" in the candidate query.`);
};
