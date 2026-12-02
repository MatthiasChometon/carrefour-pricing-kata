import { describe, expect, it } from 'vitest';
import { InMemoryRuleReportReader } from '../../testing/doubles/in-memory-rule-report-reader.ts';
import { REPORT_NOW, reportClock } from '../../testing/report-clock.ts';
import { InMemoryReportedRuleDirectory } from '../../testing/doubles/in-memory-reported-rule-directory.ts';
import { buildRuleEffectiveness } from '../../testing/rule-effectiveness.builder.ts';
import type { EffectivenessRequest } from './effectiveness-request.type.ts';
import { UnknownSegmentError } from '../directory/unknown-segment.error.ts';
import { InvalidReportPeriodError } from '../period/invalid-report-period.error.ts';
import { ReportRuleEffectiveness } from './report-rule-effectiveness.use-case.ts';

const request = (overrides: Partial<EffectivenessRequest> = {}): EffectivenessRequest => ({
  sort: 'revenue',
  order: 'desc',
  page: 1,
  pageSize: 20,
  ...overrides,
});

const directory = new InMemoryReportedRuleDirectory({ segmentCodes: ['standard', 'loyalty'] });

describe('ReportRuleEffectiveness', () => {
  it('reports on the last 30 days by default', async () => {
    // Arrange
    const reader = new InMemoryRuleReportReader();

    // Act
    const page = await new ReportRuleEffectiveness(reader, directory, reportClock).execute(
      request(),
    );

    // Assert
    expect(page.period).toEqual({ from: new Date('2026-11-01T09:00:00Z'), to: REPORT_NOW });
    expect(reader.effectivenessQueries[0]?.period).toEqual(page.period);
  });

  it('passes the filters, the sort and the page to the reader', async () => {
    // Arrange
    const reader = new InMemoryRuleReportReader();

    // Act
    await new ReportRuleEffectiveness(reader, directory, reportClock).execute(
      request({ segmentCode: 'loyalty', kind: 'percentage', sort: 'usage', order: 'asc', page: 3 }),
    );

    // Assert
    expect(reader.effectivenessQueries[0]).toMatchObject({
      segmentCode: 'loyalty',
      kind: 'percentage',
      sort: 'usage',
      order: 'asc',
      page: 3,
      pageSize: 20,
    });
  });

  it('pages the rules with the total of all pages', async () => {
    // Arrange
    const rules = [1, 2, 3].map((ruleId) =>
      buildRuleEffectiveness({ ruleId, revenueCents: ruleId * 100 }),
    );
    const useCase = new ReportRuleEffectiveness(
      new InMemoryRuleReportReader(rules),
      directory,
      reportClock,
    );

    // Act
    const page = await useCase.execute(request({ page: 2, pageSize: 2 }));

    // Assert
    expect(page).toMatchObject({ page: 2, pageSize: 2, total: 3 });
    expect(page.items.map((rule) => rule.ruleId)).toEqual([1]);
  });

  it('answers an empty page when no rule was valid over the period', async () => {
    // Act
    const page = await new ReportRuleEffectiveness(
      new InMemoryRuleReportReader(),
      directory,
      reportClock,
    ).execute(request());

    // Assert
    expect(page).toMatchObject({ items: [], total: 0 });
  });

  it('refuses a period over 366 days without querying', async () => {
    // Arrange
    const reader = new InMemoryRuleReportReader();

    // Act
    const reporting = new ReportRuleEffectiveness(reader, directory, reportClock).execute(
      request({ from: new Date('2025-01-01T00:00:00Z'), to: new Date('2026-06-01T00:00:00Z') }),
    );

    // Assert
    await expect(reporting).rejects.toThrow(InvalidReportPeriodError);
    expect(reader.effectivenessQueries).toEqual([]);
  });

  it('refuses an unknown segment without querying, like POST /quotes', async () => {
    // Arrange
    const reader = new InMemoryRuleReportReader();

    // Act
    const reporting = new ReportRuleEffectiveness(reader, directory, reportClock).execute(
      request({ segmentCode: 'gold' }),
    );

    // Assert
    await expect(reporting).rejects.toThrow(UnknownSegmentError);
    expect(reader.effectivenessQueries).toEqual([]);
  });
});
