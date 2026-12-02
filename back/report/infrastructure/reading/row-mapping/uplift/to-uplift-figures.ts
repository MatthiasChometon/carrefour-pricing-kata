import type { UpliftFigures } from '../../../../domain/uplift/uplift-figures.type.ts';
import type { UpliftRow } from './uplift-row.type.ts';

export const toUpliftFigures = (row: UpliftRow): UpliftFigures => ({
  periodRevenueCents: Number(row.period_revenue_cents),
  referenceRevenueCents: Number(row.reference_revenue_cents),
  upliftRate: row.uplift_rate === null ? null : Number(row.uplift_rate),
});
