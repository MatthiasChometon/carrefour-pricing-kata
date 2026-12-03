import { describe, expect, it } from 'vitest';
import { toDailyStatsSnapshot } from './to-daily-stats-snapshot.ts';

const REFRESHED_AT = new Date('2026-12-01T03:00:00Z');

describe('toDailyStatsSnapshot', () => {
  it('reads the bigint sums pg returns as strings, with the refresh instant once', () => {
    const snapshot = toDailyStatsSnapshot([
      {
        day: '2026-11-30',
        lines: '2',
        units: '3',
        revenue_cents: '1350',
        attributed_revenue_cents: '1200',
        discount_cents: '135',
        refreshed_at: REFRESHED_AT,
      },
    ]);

    expect(snapshot).toEqual({
      refreshedAt: REFRESHED_AT,
      days: [
        {
          day: '2026-11-30',
          lines: 2,
          units: 3,
          revenueCents: 1350,
          attributedRevenueCents: 1200,
          discountCents: 135,
        },
      ],
    });
  });

  it('fails loudly when the view has no refresh row, which the migrations always insert', () => {
    expect(() => toDailyStatsSnapshot([])).toThrow(/no row in materialized_view_refresh/);
  });
});
