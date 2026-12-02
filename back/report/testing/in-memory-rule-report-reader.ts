import type { CalendarDay } from '../domain/calendar-day.ts';
import type { DailyStatsSnapshot } from '../domain/daily-stats-snapshot.type.ts';
import type { EffectivenessQuery } from '../domain/effectiveness-query.type.ts';
import type { EffectivenessSort } from '../domain/effectiveness-sort.ts';
import type { ReportPeriod } from '../domain/report-period.type.ts';
import { RuleReportReader } from '../domain/rule-report-reader.ts';
import type { RuleEffectiveness } from '../domain/rule-effectiveness.type.ts';
import type { TargetedRevenue } from '../domain/targeted-revenue.type.ts';

const METRIC_OF: Record<EffectivenessSort, (rule: RuleEffectiveness) => number | null> = {
  revenue: (rule) => rule.revenueCents,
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
  readonly dailyStatsCalls: { ruleId: number; from: CalendarDay; to: CalendarDay }[] = [];
  readonly targetedRevenueCalls: { period: ReportPeriod; reference: ReportPeriod }[] = [];
  refreshes = 0;

  constructor(
    private readonly rules: RuleEffectiveness[] = [],
    private readonly revenue: TargetedRevenue = { periodRevenueCents: 0, referenceRevenueCents: 0 },
    private readonly refreshedAt = new Date('2026-12-01T03:00:00Z'),
  ) {
    super();
  }

  effectiveness(query: EffectivenessQuery): Promise<{ items: RuleEffectiveness[]; total: number }> {
    this.effectivenessQueries.push(query);
    const matching = this.rules.filter(
      (rule) => query.kind === undefined || rule.kind === query.kind,
    );
    const sorted = [...matching].sort(compareOn(query));
    const start = (query.page - 1) * query.pageSize;
    return Promise.resolve({
      items: sorted.slice(start, start + query.pageSize),
      total: matching.length,
    });
  }

  ruleExists(ruleId: number): Promise<boolean> {
    return Promise.resolve(this.rules.some((rule) => rule.ruleId === ruleId));
  }

  dailyStats(ruleId: number, from: CalendarDay, to: CalendarDay): Promise<DailyStatsSnapshot> {
    this.dailyStatsCalls.push({ ruleId, from, to });
    return Promise.resolve({ refreshedAt: this.refreshedAt, days: [] });
  }

  targetedRevenue(
    _ruleId: number,
    period: ReportPeriod,
    reference: ReportPeriod,
  ): Promise<TargetedRevenue> {
    this.targetedRevenueCalls.push({ period, reference });
    return Promise.resolve(this.revenue);
  }

  refreshDailyStats(): Promise<Date> {
    this.refreshes += 1;
    return Promise.resolve(this.refreshedAt);
  }
}

const compareOn =
  ({ sort, order }: EffectivenessQuery) =>
  (left: RuleEffectiveness, right: RuleEffectiveness): number => {
    const a = METRIC_OF[sort](left);
    const b = METRIC_OF[sort](right);
    if (a === b) return left.ruleId - right.ruleId;
    if (a === null) return 1;
    if (b === null) return -1;
    return order === 'asc' ? a - b : b - a;
  };
