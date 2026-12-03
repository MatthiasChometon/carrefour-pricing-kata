import type { DailyStatsSnapshot } from '../../../../domain/daily-stats/daily-stats-snapshot.type.ts';
import { RULE_DAILY_STATS_VIEW } from '../../../daily-stats/report-views.constants.ts';
import type { DailyStatsRow } from './daily-stats-row.type.ts';

/** Every row carries the same refresh instant: the snapshot takes it once. */
export const toDailyStatsSnapshot = (rows: readonly DailyStatsRow[]): DailyStatsSnapshot => {
  const refreshedAt = rows[0]?.refreshed_at;
  if (refreshedAt === undefined) {
    throw new Error(`${RULE_DAILY_STATS_VIEW} has no row in materialized_view_refresh.`);
  }
  return {
    refreshedAt,
    days: rows.map((row) => ({
      day: row.day,
      lines: Number(row.lines),
      units: Number(row.units),
      revenueCents: Number(row.revenue_cents),
      attributedRevenueCents: Number(row.attributed_revenue_cents),
      discountCents: Number(row.discount_cents),
    })),
  };
};
