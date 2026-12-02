import { describe, expect, it } from 'vitest';
import { toUpliftFigures } from './to-uplift-figures.ts';

describe('toUpliftFigures', () => {
  it('reads the bigint and numeric strings pg returns', () => {
    expect(
      toUpliftFigures({
        period_revenue_cents: '1500',
        reference_revenue_cents: '1000',
        uplift_rate: '0.5000',
      }),
    ).toEqual({ periodRevenueCents: 1500, referenceRevenueCents: 1000, upliftRate: 0.5 });
  });

  it('keeps a missing rate missing: no reference revenue to compare with', () => {
    expect(
      toUpliftFigures({
        period_revenue_cents: '0',
        reference_revenue_cents: '0',
        uplift_rate: null,
      }).upliftRate,
    ).toBeNull();
  });
});
