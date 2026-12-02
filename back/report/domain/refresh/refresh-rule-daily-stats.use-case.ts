import type { DailyStatsRefresher } from './daily-stats-refresher.ts';

/**
 * Brings the daily statistics up to date; readers keep the previous ones meanwhile. Nothing to
 * answer: the daily report carries the instant of the last refresh.
 */
export class RefreshRuleDailyStats {
  constructor(private readonly refresher: DailyStatsRefresher) {}

  async execute(): Promise<void> {
    await this.refresher.refresh();
  }
}
