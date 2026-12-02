import type { QuoteLine } from './quote-line.type.ts';

/** A priced basket: the lines in the order they were asked, and their sums. */
export type Quote = {
  lines: QuoteLine[];
  baseTotalCents: number;
  discountCents: number;
  totalCents: number;
  segmentCode: string;
  at: Date;
};
