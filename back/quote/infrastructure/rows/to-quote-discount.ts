import { oneOf } from '../../../shared/infrastructure/database/rows/parse-column.ts';
import { requiredColumn } from '../../../shared/infrastructure/database/rows/required-column.ts';
import { BuyXGetYQuoteDiscount } from '../../domain/discount/buy-x-get-y-quote-discount.ts';
import { FixedAmountQuoteDiscount } from '../../domain/discount/fixed-amount-quote-discount.ts';
import { PercentageQuoteDiscount } from '../../domain/discount/percentage-quote-discount.ts';
import type { QuoteDiscount } from '../../domain/discount/quote-discount.ts';
import {
  QUOTE_DISCOUNT_KINDS,
  type QuoteDiscountKind,
} from '../../domain/discount/quote-discount-kind.ts';
import { Money } from '../../domain/money/money.ts';
import type { CandidateRow } from './candidate-row.type.ts';

/** One reader per kind; the check constraints of the table set the fields of each kind. */
const DISCOUNT_READERS: { [K in QuoteDiscountKind]: (row: CandidateRow) => QuoteDiscount } = {
  percentage: (row) =>
    new PercentageQuoteDiscount(requiredColumn(row.basis_points, 'basis_points')),
  fixed_amount: (row) =>
    new FixedAmountQuoteDiscount(
      Money.ofCents(requiredColumn(row.amount_off_cents, 'amount_off_cents')),
    ),
  buy_x_get_y: (row) =>
    new BuyXGetYQuoteDiscount(
      requiredColumn(row.buy_quantity, 'buy_quantity'),
      requiredColumn(row.get_quantity, 'get_quantity'),
    ),
};

/** The discount of a candidate row; an unknown kind fails loudly, naming the column. */
export const toQuoteDiscount = (row: CandidateRow): QuoteDiscount => {
  const kind = oneOf(QUOTE_DISCOUNT_KINDS, requiredColumn(row.kind, 'kind'), 'kind');
  return DISCOUNT_READERS[kind](row);
};
