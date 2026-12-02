import type { CalendarDay } from '../calendar/calendar-day.ts';
import type { DailyRuleActivity } from '../exporter/daily-rule-activity.type.ts';
import type { DailyStatsSnapshot } from '../daily-stats/daily-stats-snapshot.type.ts';
import type { EffectivenessQuery } from '../effectiveness/effectiveness-query.type.ts';
import type { Ranking } from '../ranking/ranking.type.ts';
import type { RankingQuery } from '../ranking/ranking-query.type.ts';
import type { ReportPeriod } from '../period/report-period.type.ts';
import type { RuleEffectiveness } from '../effectiveness/rule-effectiveness.type.ts';
import type { UpliftFigures } from '../uplift/uplift-figures.type.ts';

/**
 * The figures the reports are made of; an abstract class so that it doubles as the Nest DI token.
 * Whether a rule or a segment exists is asked of `ReportedRuleDirectory`, and the freshness of
 * the daily statistics of `DailyStatsRefresher`.
 */
export abstract class RuleReportReader {
  /** One page of rules in the requested order, and how many match all pages together. */
  abstract effectiveness(
    query: EffectivenessQuery,
  ): Promise<{ items: RuleEffectiveness[]; total: number }>;

  /** Both ends of the ranking from one measure of the period, so they always agree. */
  abstract ranking(query: RankingQuery): Promise<Ranking>;

  /** One entry per day of [from, to), zeros on the days the rule discounted nothing. */
  abstract dailyStats(
    ruleId: number,
    from: CalendarDay,
    to: CalendarDay,
  ): Promise<DailyStatsSnapshot>;

  abstract uplift(
    ruleId: number,
    period: ReportPeriod,
    reference: ReportPeriod,
  ): Promise<UpliftFigures>;

  /** Every row of the daily statistics over the Paris days [from, to), by day then rule. */
  abstract dailyActivity(from: CalendarDay, to: CalendarDay): Promise<DailyRuleActivity[]>;
}
