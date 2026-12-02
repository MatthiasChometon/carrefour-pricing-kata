import type { Pool } from 'pg';
import type { CalendarDay } from '../../domain/calendar/calendar-day.ts';
import type { DailyRuleActivity } from '../../domain/exporter/daily-rule-activity.type.ts';
import type { DailyStatsSnapshot } from '../../domain/daily-stats/daily-stats-snapshot.type.ts';
import type { EffectivenessQuery } from '../../domain/effectiveness/effectiveness-query.type.ts';
import type { Ranking } from '../../domain/ranking/ranking.type.ts';
import type { RankingQuery } from '../../domain/ranking/ranking-query.type.ts';
import type { ReportPeriod } from '../../domain/period/report-period.type.ts';
import type { RuleEffectiveness } from '../../domain/effectiveness/rule-effectiveness.type.ts';
import { RuleReportReader } from '../../domain/reading/rule-report-reader.ts';
import type { UpliftFigures } from '../../domain/uplift/uplift-figures.type.ts';
import type { DailyActivityRow } from './row-mapping/daily-activity-row.type.ts';
import type { DailyStatsRow } from './row-mapping/daily-stats-row.type.ts';
import type { RankedRuleRow } from './row-mapping/ranked-rule-row.type.ts';
import { SORT_COLUMNS, SORT_DIRECTIONS } from './effectiveness-sort-columns.constants.ts';
import { RULE_DAILY_STATS_VIEW } from '../daily-stats/report-views.constants.ts';
import type { RuleEffectivenessRow } from './row-mapping/rule-effectiveness-row.type.ts';
import { RULE_STATS_SQL } from './rule-stats.sql.ts';
import { toDailyRuleActivity } from './row-mapping/to-daily-rule-activity.ts';
import { toRuleEffectiveness } from './row-mapping/to-rule-effectiveness.ts';
import type { UpliftRow } from './row-mapping/uplift-row.type.ts';

/** Reads the SQL objects of migration 0009: the figures are defined there, not here. */
export class PgRuleReportReader extends RuleReportReader {
  constructor(private readonly pool: Pool) {
    super();
  }

  /**
   * The total comes from a one-row subquery left-joined to the page, so that a page past the end
   * still says how many rules match. A null usage rate (no eligible receipt) sorts last both
   * ways; ties go to the lowest id.
   */
  async effectiveness(
    query: EffectivenessQuery,
  ): Promise<{ items: RuleEffectiveness[]; total: number }> {
    const order = `${SORT_COLUMNS[query.sort]} ${SORT_DIRECTIONS[query.order]} nulls last`;
    const { rows } = await this.pool.query<RuleEffectivenessRow>(
      `with stats as materialized (${RULE_STATS_SQL})
       select matching.total, page.*
       from (select count(*) as total from stats) as matching
       left join lateral (
         select stats.* from stats order by ${order}, stats.pricing_rule_id limit $5 offset $6
       ) as page on true`,
      [
        query.period.from,
        query.period.to,
        query.segmentCode ?? null,
        query.kind ?? null,
        query.pageSize,
        (query.page - 1) * query.pageSize,
      ],
    );
    return {
      items: rows.filter((row) => row.pricing_rule_id !== null).map(toRuleEffectiveness),
      total: Number(rows[0]?.total ?? 0),
    };
  }

  /**
   * One measure of the period, ranked both ways by window functions: the same order as the page
   * (null usage rate last both ways, ties to the lowest id), keeping the rules within `limit` of
   * either end.
   */
  async ranking({ period, metric, limit }: RankingQuery): Promise<Ranking> {
    const column = SORT_COLUMNS[metric];
    const { rows } = await this.pool.query<RankedRuleRow>(
      `with stats as materialized (${RULE_STATS_SQL}),
       ranked as (
         select stats.*,
           row_number() over (order by ${column} desc nulls last, stats.pricing_rule_id) as top_rank,
           row_number() over (order by ${column} asc nulls last, stats.pricing_rule_id) as flop_rank
         from stats
       )
       select * from ranked where top_rank <= $5 or flop_rank <= $5`,
      [period.from, period.to, null, null, limit],
    );
    const end = (rank: (row: RankedRuleRow) => number): RuleEffectiveness[] =>
      rows
        .filter((row) => rank(row) <= limit)
        .sort((left, right) => rank(left) - rank(right))
        .map(toRuleEffectiveness);
    return {
      top: end((row) => Number(row.top_rank)),
      flop: end((row) => Number(row.flop_rank)),
    };
  }

  async segmentExists(segmentCode: string): Promise<boolean> {
    const { rowCount } = await this.pool.query('select from customer_segment where code = $1', [
      segmentCode,
    ]);
    return rowCount === 1;
  }

  async ruleExists(ruleId: number): Promise<boolean> {
    const { rowCount } = await this.pool.query('select from pricing_rule where id = $1', [ruleId]);
    return rowCount === 1;
  }

  /** The refresh instant and the days come from one statement, so they always agree. */
  async dailyStats(
    ruleId: number,
    from: CalendarDay,
    to: CalendarDay,
  ): Promise<DailyStatsSnapshot> {
    const { rows } = await this.pool.query<DailyStatsRow>(
      // The view keeps one row per segment of a day: the trend sums them.
      `select to_char(calendar.day, 'YYYY-MM-DD') as day,
         coalesce(sum(stats.lines), 0) as lines,
         coalesce(sum(stats.units), 0) as units,
         coalesce(sum(stats.revenue_cents), 0) as revenue_cents,
         coalesce(sum(stats.discount_cents), 0) as discount_cents,
         refresh.refreshed_at
       from materialized_view_refresh as refresh
       cross join (
         select generate_series($2::date, $3::date - 1, interval '1 day')::date as day
       ) as calendar
       left join rule_daily_stats_mv as stats
         on stats.pricing_rule_id = $1 and stats.sales_day = calendar.day
       where refresh.view_name = $4
       group by calendar.day, refresh.refreshed_at
       order by calendar.day`,
      [ruleId, from, to, RULE_DAILY_STATS_VIEW],
    );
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
        discountCents: Number(row.discount_cents),
      })),
    };
  }

  async uplift(
    ruleId: number,
    period: ReportPeriod,
    reference: ReportPeriod,
  ): Promise<UpliftFigures> {
    const { rows } = await this.pool.query<UpliftRow>(
      `select period_revenue_cents, reference_revenue_cents, uplift_rate
       from rule_uplift($1, $2, $3, $4, $5)`,
      [ruleId, period.from, period.to, reference.from, reference.to],
    );
    const row = rows[0];
    if (row === undefined) {
      throw new Error('rule_uplift() returned no row.');
    }
    return {
      periodRevenueCents: Number(row.period_revenue_cents),
      referenceRevenueCents: Number(row.reference_revenue_cents),
      upliftRate: row.uplift_rate === null ? null : Number(row.uplift_rate),
    };
  }

  async refreshDailyStats(): Promise<Date> {
    const { rows } = await this.pool.query<{ refreshed_at: Date }>(
      'select refresh_rule_daily_stats() as refreshed_at',
    );
    const refreshedAt = rows[0]?.refreshed_at;
    if (refreshedAt === undefined) {
      throw new Error('refresh_rule_daily_stats() returned no row.');
    }
    return refreshedAt;
  }

  /**
   * The watermark of rule_effectiveness_summed (migration 0012): the Paris day of the last
   * refresh minus 15 minutes, so that a sale stamped late on the day before but committed after
   * the refresh started is never taken as exported.
   */
  async dailyStatsClosedUntil(): Promise<CalendarDay> {
    const { rows } = await this.pool.query<{ closed_until: string }>(
      `select to_char(
         ((refresh.refreshed_at - interval '15 minutes') at time zone 'Europe/Paris')::date,
         'YYYY-MM-DD'
       ) as closed_until
       from materialized_view_refresh as refresh
       where refresh.view_name = $1`,
      [RULE_DAILY_STATS_VIEW],
    );
    const closedUntil = rows[0]?.closed_until;
    if (closedUntil === undefined) {
      throw new Error(`${RULE_DAILY_STATS_VIEW} has no row in materialized_view_refresh.`);
    }
    return closedUntil;
  }

  /** A range scan of rule_daily_stats_mv_day_idx; the order makes the export reproducible. */
  async dailyActivity(from: CalendarDay, to: CalendarDay): Promise<DailyRuleActivity[]> {
    const { rows } = await this.pool.query<DailyActivityRow>(
      `select to_char(stats.sales_day, 'YYYY-MM-DD') as day, stats.pricing_rule_id,
         stats.segment_code, stats.lines, stats.units, stats.revenue_cents, stats.discount_cents,
         stats.sales, stats.basket_cents, stats.eligible_sales
       from rule_daily_stats_mv as stats
       where stats.sales_day >= $1::date and stats.sales_day < $2::date
       order by stats.sales_day, stats.pricing_rule_id, stats.segment_code`,
      [from, to],
    );
    return rows.map(toDailyRuleActivity);
  }
}
