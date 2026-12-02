/**
 * Revenue after discounts of the products a rule targets, over the period and the reference, and
 * how it moved: `(period - reference) / reference`, computed by SQL `rule_uplift` (the one
 * definition, like the usage rate), rounded to 4 decimals, null when the reference revenue is 0.
 */
export type UpliftFigures = {
  periodRevenueCents: number;
  referenceRevenueCents: number;
  upliftRate: number | null;
};
