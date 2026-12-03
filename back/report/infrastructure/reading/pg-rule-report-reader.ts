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
import type { DailyActivityRow } from './row-mapping/daily/daily-activity-row.type.ts';
import type { DailyStatsRow } from './row-mapping/daily/daily-stats-row.type.ts';
import type { RankedRuleRow } from './row-mapping/effectiveness/ranked-rule-row.type.ts';
import { SORT_COLUMNS, SORT_DIRECTIONS } from './effectiveness-sort-columns.constants.ts';
import { RULE_DAILY_STATS_VIEW } from '../daily-stats/report-views.constants.ts';
import type { RuleEffectivenessRow } from './row-mapping/effectiveness/rule-effectiveness-row.type.ts';
import { RULE_STATS_SQL } from './rule-stats.sql.ts';
import { toDailyRuleActivity } from './row-mapping/daily/to-daily-rule-activity.ts';
import { toDailyStatsSnapshot } from './row-mapping/daily/to-daily-stats-snapshot.ts';
import { toRuleEffectiveness } from './row-mapping/effectiveness/to-rule-effectiveness.ts';
import { toUpliftFigures } from './row-mapping/uplift/to-uplift-figures.ts';
import type { UpliftRow } from './row-mapping/uplift/uplift-row.type.ts';

/**
 * Reads the SQL objects of migrations 0009 to 0012, which 0014 redefined over published views and
 * 0016 gave the attributed revenue: the figures are defined there, not here.
 */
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
         coalesce(sum(stats.attributed_revenue_cents), 0) as attributed_revenue_cents,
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
    return toDailyStatsSnapshot(rows);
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
    return toUpliftFigures(row);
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
