import type { CalendarDay } from '../calendar/calendar-day.ts';
import type { DailyRuleActivity } from '../exporter/daily-rule-activity.type.ts';
import type { DailyStatsSnapshot } from '../daily-stats/daily-stats-snapshot.type.ts';
import type { EffectivenessQuery } from '../effectiveness/effectiveness-query.type.ts';
import type { Ranking } from '../ranking/ranking.type.ts';
import type { RankingQuery } from '../ranking/ranking-query.type.ts';
import type { ReportPeriod } from '../period/report-period.type.ts';
import type { RuleEffectiveness } from '../effectiveness/rule-effectiveness.type.ts';
import type { UpliftFigures } from '../uplift/uplift-figures.type.ts';

/** Read side of the reports; an abstract class so that it doubles as the Nest DI token. */
export abstract class RuleReportReader {
  /** One page of rules in the requested order, and how many match all pages together. */
  abstract effectiveness(
    query: EffectivenessQuery,
  ): Promise<{ items: RuleEffectiveness[]; total: number }>;

  /** Both ends of the ranking from one measure of the period, so they always agree. */
  abstract ranking(query: RankingQuery): Promise<Ranking>;

  abstract segmentExists(segmentCode: string): Promise<boolean>;

  abstract ruleExists(ruleId: number): Promise<boolean>;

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

  /** Refreshes the daily statistics and returns the instant they now reflect. */
  abstract refreshDailyStats(): Promise<Date>;

  /**
   * The first Paris day the daily statistics do not hold whole: every earlier day is complete
   * there. It only moves forward, with each refresh.
   */
  abstract dailyStatsClosedUntil(): Promise<CalendarDay>;

  /** Every row of the daily statistics over the Paris days [from, to), by day then rule. */
  abstract dailyActivity(from: CalendarDay, to: CalendarDay): Promise<DailyRuleActivity[]>;
}
