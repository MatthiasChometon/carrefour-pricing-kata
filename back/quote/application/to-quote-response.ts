import type { Quote } from '../domain/quote.type.ts';
import type { QuoteResponse } from './quote-response.type.ts';

export const toQuoteResponse = ({ at, ...quote }: Quote): QuoteResponse => ({
  ...quote,
  at: at.toISOString(),
});
