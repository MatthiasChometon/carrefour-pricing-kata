import type { Pool } from 'pg';
import type { CalendarDay } from '../../domain/calendar/calendar-day.ts';
import { DailyStatsRefresher } from '../../domain/refresh/daily-stats-refresher.ts';
import type { ClosedUntilRow } from './closed-until-row.type.ts';
import { CLOSING_DELAY, REPORT_TIME_ZONE } from './daily-stats-closing.constants.ts';
import type { RefreshRow } from './refresh-row.type.ts';
import { RULE_DAILY_STATS_VIEW } from './report-views.constants.ts';

/** Drives rule_daily_stats_mv through the SQL function and table of migration 0009. */
export class PgDailyStatsRefresher extends DailyStatsRefresher {
  constructor(private readonly pool: Pool) {
    super();
  }

  async refresh(): Promise<Date> {
    const { rows } = await this.pool.query<RefreshRow>(
      'select refresh_rule_daily_stats() as refreshed_at',
    );
    const refreshedAt = rows[0]?.refreshed_at;
    if (refreshedAt === undefined) {
      throw new Error('refresh_rule_daily_stats() returned no row.');
    }
    return refreshedAt;
  }

  /**
   * The Paris day of the last refresh minus the closing delay, so that a sale stamped late on the
   * day before but committed after the refresh started is never taken as exported.
   */
  async closedUntil(): Promise<CalendarDay> {
    const { rows } = await this.pool.query<ClosedUntilRow>(
      `select to_char(
         ((refresh.refreshed_at - $2::interval) at time zone $3)::date,
         'YYYY-MM-DD'
       ) as closed_until
       from materialized_view_refresh as refresh
       where refresh.view_name = $1`,
      [RULE_DAILY_STATS_VIEW, CLOSING_DELAY, REPORT_TIME_ZONE],
    );
    const closedUntil = rows[0]?.closed_until;
    if (closedUntil === undefined) {
      throw new Error(`${RULE_DAILY_STATS_VIEW} has no row in materialized_view_refresh.`);
    }
    return closedUntil;
  }
}
