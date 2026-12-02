import type { QuoteRequest } from '../domain/request/quote-request.type.ts';
import type { QuoteRequestDto } from './dto/quote-request.dto.ts';

export const toQuoteRequest = (body: QuoteRequestDto): QuoteRequest => ({
  lines: body.lines.map(({ productId, quantity }) => ({ productId, quantity })),
  segmentCode: body.segmentCode,
  at: body.at === undefined ? undefined : new Date(body.at),
});
