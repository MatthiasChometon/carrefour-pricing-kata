import type { CalendarDay } from '../../domain/calendar/calendar-day.ts';
import type { DailyRuleActivity } from '../../domain/exporter/daily-rule-activity.type.ts';
import type { DailyStatsSnapshot } from '../../domain/daily-stats/daily-stats-snapshot.type.ts';
import type { EffectivenessQuery } from '../../domain/effectiveness/effectiveness-query.type.ts';
import type {
  EffectivenessSort,
  SortOrder,
} from '../../domain/effectiveness/ordering/effectiveness-sort.ts';
import type { Ranking } from '../../domain/ranking/ranking.type.ts';
import type { RankingQuery } from '../../domain/ranking/ranking-query.type.ts';
import type { ReportPeriod } from '../../domain/period/report-period.type.ts';
import { RuleReportReader } from '../../domain/reading/rule-report-reader.ts';
import type { RuleEffectiveness } from '../../domain/effectiveness/rule-effectiveness.type.ts';
import type { UpliftFigures } from '../../domain/uplift/uplift-figures.type.ts';
import { REFRESHED_AT } from '../report-clock.ts';

const METRIC_OF: Record<EffectivenessSort, (rule: RuleEffectiveness) => number | null> = {
  revenue: (rule) => rule.revenueCents,
  attributedRevenue: (rule) => rule.attributedRevenueCents,
  discount: (rule) => rule.discountCents,
  units: (rule) => rule.units,
  usage: (rule) => rule.usageRate,
};

/**
 * Serves the rules it was given, already measured: the SQL definitions of the metrics are covered
 * by the adapter integration tests. Sorts and pages like the adapter (nulls last, then by id) and
 * records what the use cases asked for.
 */
export class InMemoryRuleReportReader extends RuleReportReader {
  readonly effectivenessQueries: EffectivenessQuery[] = [];
  readonly rankingQueries: RankingQuery[] = [];
  readonly dailyStatsCalls: { ruleId: number; from: CalendarDay; to: CalendarDay }[] = [];
  readonly upliftCalls: { period: ReportPeriod; reference: ReportPeriod }[] = [];
  readonly activityCalls: { from: CalendarDay; to: CalendarDay }[] = [];
  /** Rows of the daily view, served by day range like the adapter. */
  activity: DailyRuleActivity[] = [];

  constructor(
    private readonly rules: RuleEffectiveness[] = [],
    private readonly figures: UpliftFigures = {
      periodRevenueCents: 0,
      referenceRevenueCents: 0,
      upliftRate: null,
    },
    private readonly refreshedAt = REFRESHED_AT,
  ) {
    super();
  }

  effectiveness(query: EffectivenessQuery): Promise<{ items: RuleEffectiveness[]; total: number }> {
    this.effectivenessQueries.push(query);
    const matching = this.rules.filter(
      (rule) => query.kind === undefined || rule.kind === query.kind,
    );
    const sorted = [...matching].sort(compareOn(query.sort, query.order));
    const start = (query.page - 1) * query.pageSize;
    return Promise.resolve({
      items: sorted.slice(start, start + query.pageSize),
      total: matching.length,
    });
  }

  ranking(query: RankingQuery): Promise<Ranking> {
    this.rankingQueries.push(query);
    const ranked = (order: SortOrder): RuleEffectiveness[] =>
      [...this.rules].sort(compareOn(query.metric, order)).slice(0, query.limit);
    return Promise.resolve({ top: ranked('desc'), flop: ranked('asc') });
  }

  dailyStats(ruleId: number, from: CalendarDay, to: CalendarDay): Promise<DailyStatsSnapshot> {
    this.dailyStatsCalls.push({ ruleId, from, to });
    return Promise.resolve({ refreshedAt: this.refreshedAt, days: [] });
  }

  uplift(_ruleId: number, period: ReportPeriod, reference: ReportPeriod): Promise<UpliftFigures> {
    this.upliftCalls.push({ period, reference });
    return Promise.resolve(this.figures);
  }

  dailyActivity(from: CalendarDay, to: CalendarDay): Promise<DailyRuleActivity[]> {
    this.activityCalls.push({ from, to });
    return Promise.resolve(this.activity.filter((row) => row.day >= from && row.day < to));
  }
}

const compareOn =
  (sort: EffectivenessSort, order: SortOrder) =>
  (left: RuleEffectiveness, right: RuleEffectiveness): number => {
    const a = METRIC_OF[sort](left);
    const b = METRIC_OF[sort](right);
    if (a === b) return left.ruleId - right.ruleId;
    if (a === null) return 1;
    if (b === null) return -1;
    return order === 'asc' ? a - b : b - a;
  };
