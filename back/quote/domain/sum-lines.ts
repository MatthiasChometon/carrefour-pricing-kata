import type { QuoteLine } from './quote-line.type.ts';

type QuoteTotals = {
  lines: QuoteLine[];
  baseTotalCents: number;
  discountCents: number;
  totalCents: number;
};

/** The basket totals are the sums of the line figures, so they always add up. */
export const sumLines = (lines: QuoteLine[]): QuoteTotals => ({
  lines,
  baseTotalCents: sum(lines, (line) => line.baseTotalCents),
  discountCents: sum(lines, (line) => line.discountCents),
  totalCents: sum(lines, (line) => line.totalCents),
});

const sum = (lines: QuoteLine[], figure: (line: QuoteLine) => number): number =>
  lines.reduce((total, line) => total + figure(line), 0);
