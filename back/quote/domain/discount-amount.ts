import type { LinePricing } from './line-pricing.type.ts';
import type { QuoteDiscount } from './quote-discount.type.ts';

const BASIS_POINTS_PER_WHOLE = 10_000n;
const HALF = BASIS_POINTS_PER_WHOLE / 2n;

/**
 * What `discount` takes off a line whose amount still to pay is `amountLeftCents`, in integer
 * cents, never more than that amount (ADR 0013):
 * - percentage: of the amount left, rounded half up to the cent;
 * - fixed amount: per unit, so amount × quantity;
 * - buy X get Y: floor(quantity / (X + Y)) × Y units free, at the unit price.
 */
export const discountAmount = (
  discount: QuoteDiscount,
  line: LinePricing,
  amountLeftCents: number,
): number => Math.min(uncappedAmount(discount, line, amountLeftCents), amountLeftCents);

const uncappedAmount = (
  discount: QuoteDiscount,
  { unitPriceCents, quantity }: LinePricing,
  amountLeftCents: number,
): number => {
  switch (discount.kind) {
    case 'percentage':
      return percentageOf(amountLeftCents, discount.basisPoints);
    case 'fixed_amount':
      return discount.amountOffCents * quantity;
    case 'buy_x_get_y':
      return freeUnits(quantity, discount.buyQuantity, discount.getQuantity) * unitPriceCents;
  }
};

/** Half up on a non-negative amount; BigInt because cents × basis points may pass 2^53. */
const percentageOf = (amountCents: number, basisPoints: number): number =>
  Number((BigInt(amountCents) * BigInt(basisPoints) + HALF) / BASIS_POINTS_PER_WHOLE);

const freeUnits = (quantity: number, buyQuantity: number, getQuantity: number): number =>
  Math.floor(quantity / (buyQuantity + getQuantity)) * getQuantity;
