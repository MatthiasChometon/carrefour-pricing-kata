import { describe, expect, it } from 'vitest';
import { upliftRate } from './uplift-rate.ts';

describe('upliftRate', () => {
  it('is null when the reference revenue is zero', () => {
    // Act & Assert
    expect(upliftRate({ periodRevenueCents: 1500, referenceRevenueCents: 0 })).toBeNull();
  });

  it('is zero when nothing changed', () => {
    // Act & Assert
    expect(upliftRate({ periodRevenueCents: 1500, referenceRevenueCents: 1500 })).toBe(0);
  });

  it.each([
    [1500, 1000, 0.5],
    [500, 1000, -0.5],
    [0, 1000, -1],
    [6257052, 7150692, -0.125],
    [2, 3, -0.3333],
    // Exactly 0.00005: half away from zero, as round(numeric) in PostgreSQL.
    [20001, 20000, 0.0001],
    [19999, 20000, -0.0001],
    // Below half of the last decimal: zero, never a negative zero.
    [199999, 200000, 0],
  ])('from %i against %i cents is %d', (period, reference, rate) => {
    // Act & Assert
    expect(upliftRate({ periodRevenueCents: period, referenceRevenueCents: reference })).toBe(rate);
  });
});
