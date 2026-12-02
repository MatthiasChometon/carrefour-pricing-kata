import { describe, expect, it } from 'vitest';
import { InMemoryRuleReportReader } from '../../testing/doubles/in-memory-rule-report-reader.ts';
import { RefreshRuleDailyStats } from './refresh-rule-daily-stats.use-case.ts';

describe('RefreshRuleDailyStats', () => {
  it('refreshes the daily statistics once', async () => {
    // Arrange
    const reader = new InMemoryRuleReportReader();

    // Act
    await new RefreshRuleDailyStats(reader).execute();

    // Assert
    expect(reader.refreshes).toBe(1);
  });
});
