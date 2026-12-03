const BASIS_POINTS_PER_WHOLE = 10_000n;
const HALF = BASIS_POINTS_PER_WHOLE / 2n;

/**
 * `basisPoints` / 10 000 of `cents`, rounded half up (ADR 0013): the only rounding of a quote.
 * BigInt because the product may pass 2^53.
 */
export const percentageOfCents = (cents: number, basisPoints: number): number =>
  Number((BigInt(cents) * BigInt(basisPoints) + HALF) / BASIS_POINTS_PER_WHOLE);
