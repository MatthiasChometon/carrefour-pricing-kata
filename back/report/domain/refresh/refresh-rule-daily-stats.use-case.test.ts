import { describe, expect, it } from 'vitest';
import { InMemoryDailyStatsRefresher } from '../../testing/doubles/in-memory-daily-stats-refresher.ts';
import { RefreshRuleDailyStats } from './refresh-rule-daily-stats.use-case.ts';

describe('RefreshRuleDailyStats', () => {
  it('refreshes the daily statistics once', async () => {
    // Arrange
    const refresher = new InMemoryDailyStatsRefresher();

    // Act
    await new RefreshRuleDailyStats(refresher).execute();

    // Assert
    expect(refresher.refreshes).toBe(1);
  });
});
