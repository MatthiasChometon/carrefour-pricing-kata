import type { Pool } from 'pg';
import type { CalendarDay } from '../domain/calendar-day.ts';
import type { DailyStatsSnapshot } from '../domain/daily-stats-snapshot.type.ts';
import type { EffectivenessQuery } from '../domain/effectiveness-query.type.ts';
import type { ReportPeriod } from '../domain/report-period.type.ts';
import type { RuleEffectiveness } from '../domain/rule-effectiveness.type.ts';
import { RuleReportReader } from '../domain/rule-report-reader.ts';
import type { TargetedRevenue } from '../domain/targeted-revenue.type.ts';
import type { DailyStatsRow } from './daily-stats-row.type.ts';
import { SORT_COLUMNS, SORT_DIRECTIONS } from './effectiveness-sort-columns.constants.ts';
import { RULE_DAILY_STATS_VIEW } from './report-views.constants.ts';
import type { RuleEffectivenessRow } from './rule-effectiveness-row.type.ts';
import { toRuleEffectiveness } from './to-rule-effectiveness.ts';

type RevenueRow = { period_revenue_cents: string; reference_revenue_cents: string };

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
      `with stats as materialized (
         select rule.id as pricing_rule_id, rule.name, rule.kind, rule.status, rule.segment_code,
           effectiveness.lines, effectiveness.units, effectiveness.revenue_cents,
           effectiveness.discount_cents, effectiveness.sales, effectiveness.average_basket_cents,
           effectiveness.eligible_sales, effectiveness.usage_rate
         from rule_effectiveness($1, $2, $3) as effectiveness
         join pricing_rule as rule on rule.id = effectiveness.pricing_rule_id
         where $4::pricing_rule_kind is null or rule.kind = $4::pricing_rule_kind
       )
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
      `select to_char(calendar.day, 'YYYY-MM-DD') as day,
         coalesce(stats.lines, 0) as lines,
         coalesce(stats.units, 0) as units,
         coalesce(stats.revenue_cents, 0) as revenue_cents,
         coalesce(stats.discount_cents, 0) as discount_cents,
         refresh.refreshed_at
       from materialized_view_refresh as refresh
       cross join generate_series($2::date, $3::date - 1, interval '1 day') as calendar (day)
       left join rule_daily_stats_mv as stats
         on stats.pricing_rule_id = $1 and stats.sales_day = calendar.day::date
       where refresh.view_name = $4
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

  async targetedRevenue(
    ruleId: number,
    period: ReportPeriod,
    reference: ReportPeriod,
  ): Promise<TargetedRevenue> {
    const { rows } = await this.pool.query<RevenueRow>(
      `select period_revenue_cents, reference_revenue_cents
       from rule_uplift($1, $2, $3, $4, $5)`,
      [ruleId, period.from, period.to, reference.from, reference.to],
    );
    return {
      periodRevenueCents: Number(rows[0]?.period_revenue_cents),
      referenceRevenueCents: Number(rows[0]?.reference_revenue_cents),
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
}
