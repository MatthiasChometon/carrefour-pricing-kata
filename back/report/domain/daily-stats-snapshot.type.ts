import type { DailyRuleStats } from './daily-rule-stats.type.ts';

/** Days read from the materialized view, and when that view was last refreshed. */
export type DailyStatsSnapshot = {
  refreshedAt: Date;
  days: DailyRuleStats[];
};
