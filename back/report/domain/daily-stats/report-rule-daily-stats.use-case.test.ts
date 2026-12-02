import { describe, expect, it } from 'vitest';
import { InMemoryRuleReportReader } from '../../testing/doubles/in-memory-rule-report-reader.ts';
import { reportClock } from '../../testing/report-clock.ts';
import { InMemoryReportedRuleDirectory } from '../../testing/doubles/in-memory-reported-rule-directory.ts';
import { InvalidReportPeriodError } from '../period/invalid-report-period.error.ts';
import { ReportRuleDailyStats } from './report-rule-daily-stats.use-case.ts';
import { ReportedRuleNotFoundError } from '../directory/reported-rule-not-found.error.ts';

const reader = (): InMemoryRuleReportReader => new InMemoryRuleReportReader();
const directory = new InMemoryReportedRuleDirectory({ ruleIds: [7] });

describe('ReportRuleDailyStats', () => {
  it('defaults to the last 30 full days in Paris, today excluded', async () => {
    // Arrange
    const stats = reader();

    // Act
    const report = await new ReportRuleDailyStats(stats, directory, reportClock).execute({
      ruleId: 7,
    });

    // Assert
    expect(report).toMatchObject({ ruleId: 7, from: '2026-11-01', to: '2026-12-01' });
    expect(stats.dailyStatsCalls).toEqual([{ ruleId: 7, from: '2026-11-01', to: '2026-12-01' }]);
  });

  it('returns the refresh instant of the statistics', async () => {
    // Act
    const report = await new ReportRuleDailyStats(reader(), directory, reportClock).execute({
      ruleId: 7,
      from: '2026-10-01',
      to: '2026-10-02',
    });

    // Assert
    expect(report.refreshedAt).toEqual(new Date('2026-12-01T03:00:00Z'));
  });

  it.each([
    ['no day', '2026-11-01', '2026-11-01'],
    ['367 days', '2025-11-01', '2026-11-03'],
  ])('rejects %s', async (_case, from, to) => {
    // Act & Assert
    await expect(
      new ReportRuleDailyStats(reader(), directory, reportClock).execute({ ruleId: 7, from, to }),
    ).rejects.toThrow(InvalidReportPeriodError);
  });

  it('rejects an unknown rule', async () => {
    // Act & Assert
    await expect(
      new ReportRuleDailyStats(reader(), directory, reportClock).execute({ ruleId: 99 }),
    ).rejects.toThrow(ReportedRuleNotFoundError);
  });
});
