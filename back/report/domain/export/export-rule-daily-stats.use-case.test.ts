import { describe, expect, it } from 'vitest';
import { buildDailyRuleActivity } from '../../testing/daily-rule-activity.builder.ts';
import { InMemoryReportExporter } from '../../testing/doubles/in-memory-report-exporter.ts';
import { InMemoryDailyStatsRefresher } from '../../testing/doubles/in-memory-daily-stats-refresher.ts';
import { InMemoryRuleReportReader } from '../../testing/doubles/in-memory-rule-report-reader.ts';
import { REPORT_NOW, reportClock } from '../../testing/report-clock.ts';
import { ExportPeriodNotClosedError } from './export-period-not-closed.error.ts';
import { ExportRuleDailyStats } from './export-rule-daily-stats.use-case.ts';
import { InvalidReportPeriodError } from '../period/invalid-report-period.error.ts';

const NOVEMBER_29 = buildDailyRuleActivity({ day: '2026-11-29', ruleId: 7 });
const NOVEMBER_30 = buildDailyRuleActivity({
  day: '2026-11-30',
  ruleId: 8,
  segmentCode: 'loyalty',
});

const setUp = (): {
  reader: InMemoryRuleReportReader;
  exporter: InMemoryReportExporter;
  exportStats: ExportRuleDailyStats;
} => {
  const reader = new InMemoryRuleReportReader();
  reader.activity = [NOVEMBER_29, NOVEMBER_30];
  const exporter = new InMemoryReportExporter();
  const refresher = new InMemoryDailyStatsRefresher();
  return {
    reader,
    exporter,
    exportStats: new ExportRuleDailyStats(reader, refresher, exporter, reportClock),
  };
};

describe('ExportRuleDailyStats', () => {
  it('defaults to the last day the daily statistics hold whole', async () => {
    // Arrange
    const { exporter, exportStats } = setUp();

    // Act
    const summary = await exportStats.execute({});

    // Assert
    expect(summary).toEqual({
      from: '2026-11-30',
      to: '2026-12-01',
      days: 1,
      rows: 1,
      exportedAt: REPORT_NOW,
    });
    expect(exporter.batches).toEqual([
      { from: '2026-11-30', to: '2026-12-01', rows: [NOVEMBER_30], exportedAt: REPORT_NOW },
    ]);
  });

  it('exports every row of the requested days', async () => {
    // Arrange
    const { reader, exporter, exportStats } = setUp();

    // Act
    const summary = await exportStats.execute({ from: '2026-11-28', to: '2026-12-01' });

    // Assert
    expect(summary).toMatchObject({ days: 3, rows: 2 });
    expect(reader.activityCalls).toEqual([{ from: '2026-11-28', to: '2026-12-01' }]);
    expect(exporter.rows()).toEqual([NOVEMBER_29, NOVEMBER_30]);
  });

  it('replaces the days exported again instead of adding to them', async () => {
    // Arrange
    const { reader, exporter, exportStats } = setUp();
    await exportStats.execute({ from: '2026-11-29', to: '2026-12-01' });
    reader.activity = [{ ...NOVEMBER_29, lines: 5 }];

    // Act
    await exportStats.execute({ from: '2026-11-29', to: '2026-12-01' });

    // Assert
    expect(exporter.rows()).toEqual([{ ...NOVEMBER_29, lines: 5 }]);
  });

  it('refuses a day the daily statistics do not hold whole yet', async () => {
    // Arrange
    const { exporter, exportStats } = setUp();

    // Act & Assert
    await expect(exportStats.execute({ from: '2026-11-30', to: '2026-12-02' })).rejects.toThrow(
      new ExportPeriodNotClosedError('2026-12-01'),
    );
    expect(exporter.batches).toEqual([]);
  });

  it.each([
    ['no day', '2026-11-01', '2026-11-01'],
    ['32 days', '2026-10-30', '2026-12-01'],
  ])('rejects %s', async (_case, from, to) => {
    // Arrange
    const { exportStats } = setUp();

    // Act & Assert
    await expect(exportStats.execute({ from, to })).rejects.toThrow(InvalidReportPeriodError);
  });
});
