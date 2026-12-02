import type { RuleReportReader } from '../reading/rule-report-reader.ts';

/** Brings the daily statistics up to date; readers keep the previous ones meanwhile. */
export class RefreshRuleDailyStats {
  constructor(private readonly reader: RuleReportReader) {}

  execute(): Promise<Date> {
    return this.reader.refreshDailyStats();
  }
}
