import type { QuoteLine } from '../domain/quote-line.type.ts';

/** A quote as the API shows it (documented by QuoteResponseDto): the instant as an ISO string. */
export type QuoteResponse = {
  lines: QuoteLine[];
  baseTotalCents: number;
  discountCents: number;
  totalCents: number;
  segmentCode: string;
  at: string;
};
