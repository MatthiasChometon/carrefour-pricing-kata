/** A basket to price; the segment and the instant fall back to `standard` and now. */
export type QuoteRequest = {
  lines: { productId: number; quantity: number }[];
  segmentCode?: string | undefined;
  at?: Date | undefined;
};
