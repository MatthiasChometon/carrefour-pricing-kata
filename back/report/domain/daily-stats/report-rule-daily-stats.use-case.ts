import type { Clock } from '../../../shared/domain/clock.type.ts';
import { addDays, type CalendarDay, daysBetween, parisDayOf } from '../calendar/calendar-day.ts';
import type { DailyStatsRequest } from './daily-stats-request.type.ts';
import { InvalidReportPeriodError } from '../period/invalid-report-period.error.ts';
import { DEFAULT_PERIOD_DAYS, MAX_PERIOD_DAYS } from '../period/report-period.constants.ts';
import { ReportedRuleNotFoundError } from '../directory/reported-rule-not-found.error.ts';
import type { RuleDailyStats } from './rule-daily-stats.type.ts';
import type { RuleReportReader } from '../reading/rule-report-reader.ts';
import type { ReportedRuleDirectory } from '../directory/reported-rule-directory.ts';

/** By default the last 30 full days in Paris: today is still being sold, so it is left out. */
export class ReportRuleDailyStats {
  constructor(
    private readonly reader: RuleReportReader,
    private readonly directory: ReportedRuleDirectory,
    private readonly clock: Clock,
  ) {}

  async execute({
    ruleId,
    from: requestedFrom,
    to: requestedTo,
  }: DailyStatsRequest): Promise<RuleDailyStats> {
    const to = requestedTo ?? parisDayOf(this.clock());
    const from = requestedFrom ?? addDays(to, -DEFAULT_PERIOD_DAYS);
    checkDays(from, to);
    if (!(await this.directory.ruleExists(ruleId))) {
      throw new ReportedRuleNotFoundError(ruleId);
    }
    return { ruleId, from, to, ...(await this.reader.dailyStats(ruleId, from, to)) };
  }
}

const checkDays = (from: CalendarDay, to: CalendarDay): void => {
  const days = daysBetween(from, to);
  if (days <= 0) {
    throw new InvalidReportPeriodError('`from` must be before `to`.');
  }
  if (days > MAX_PERIOD_DAYS) {
    throw new InvalidReportPeriodError(`A report covers at most ${MAX_PERIOD_DAYS} days.`);
  }
};
