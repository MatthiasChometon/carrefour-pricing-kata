import type { PricedBasket } from './pricing/priced-basket.type.ts';

/** A priced basket: the lines in the order they were asked, their sums, segment and instant. */
export type Quote = PricedBasket & {
  segmentCode: string;
  at: Date;
};
