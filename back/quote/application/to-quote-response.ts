import type { AppliedRule } from '../domain/pricing/applied-rule.type.ts';
import type { QuoteLine } from '../domain/pricing/quote-line.type.ts';
import type { Quote } from '../domain/quote.type.ts';
import type {
  AppliedRuleResponse,
  QuoteLineResponse,
  QuoteResponse,
} from './quote-response.type.ts';

/** The domain quote, in `Money`, as the API shows it: every amount in integer cents. */
export const toQuoteResponse = (quote: Quote): QuoteResponse => ({
  lines: quote.lines.map(toQuoteLineResponse),
  baseTotalCents: quote.baseTotal.cents,
  discountCents: quote.discount.cents,
  totalCents: quote.total.cents,
  segmentCode: quote.segmentCode,
  at: quote.at.toISOString(),
});

const toQuoteLineResponse = (line: QuoteLine): QuoteLineResponse => ({
  productId: line.productId,
  label: line.label,
  quantity: line.quantity,
  unitPriceCents: line.unitPrice.cents,
  baseTotalCents: line.baseTotal.cents,
  discountCents: line.discount.cents,
  totalCents: line.total.cents,
  appliedRules: line.appliedRules.map(toAppliedRuleResponse),
});

const toAppliedRuleResponse = (rule: AppliedRule): AppliedRuleResponse => ({
  id: rule.id,
  name: rule.name,
  kind: rule.kind,
  discountCents: rule.discount.cents,
});
