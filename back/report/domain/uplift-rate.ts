import type { TargetedRevenue } from './targeted-revenue.type.ts';

const RATE_SCALE = 10_000;

/**
 * (period - reference) / reference, rounded half away from zero to 4 decimals like PostgreSQL's
 * round(numeric), in integer arithmetic so that no binary float rounds it the other way. Null
 * when the reference revenue is zero: no growth rate exists from nothing.
 */
export const upliftRate = ({
  periodRevenueCents,
  referenceRevenueCents,
}: TargetedRevenue): number | null => {
  if (referenceRevenueCents === 0) {
    return null;
  }
  const scaledGain = (periodRevenueCents - referenceRevenueCents) * RATE_SCALE;
  const rounded = Math.floor(
    (2 * Math.abs(scaledGain) + referenceRevenueCents) / (2 * referenceRevenueCents),
  );
  return rounded === 0 ? 0 : (Math.sign(scaledGain) * rounded) / RATE_SCALE;
};
