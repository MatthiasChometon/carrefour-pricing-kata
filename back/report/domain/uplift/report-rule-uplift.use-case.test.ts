import { describe, expect, it } from 'vitest';
import { InMemoryRuleReportReader } from '../../testing/doubles/in-memory-rule-report-reader.ts';
import { REPORT_NOW, reportClock } from '../../testing/report-clock.ts';
import { buildRuleEffectiveness } from '../../testing/rule-effectiveness.builder.ts';
import { ReportRuleUplift } from './report-rule-uplift.use-case.ts';
import { ReportedRuleNotFoundError } from '../directory/reported-rule-not-found.error.ts';

const RULE = buildRuleEffectiveness({ ruleId: 7 });

describe('ReportRuleUplift', () => {
  it('compares the last 30 days with the 30 days before by default', async () => {
    // Arrange
    const reader = new InMemoryRuleReportReader([RULE], {
      periodRevenueCents: 1500,
      referenceRevenueCents: 1000,
      upliftRate: 0.5,
    });

    // Act
    const uplift = await new ReportRuleUplift(reader, reportClock).execute({ ruleId: 7 });

    // Assert
    expect(uplift).toEqual({
      ruleId: 7,
      period: { from: new Date('2026-11-01T09:00:00Z'), to: REPORT_NOW },
      reference: {
        from: new Date('2026-10-02T08:00:00Z'), // 10:00 in Paris, summer time
        to: new Date('2026-11-01T09:00:00Z'),
      },
      periodRevenueCents: 1500,
      referenceRevenueCents: 1000,
      upliftRate: 0.5,
    });
  });

  it('rejects an unknown rule', async () => {
    // Act & Assert
    await expect(
      new ReportRuleUplift(new InMemoryRuleReportReader([RULE]), reportClock).execute({
        ruleId: 99,
      }),
    ).rejects.toThrow(ReportedRuleNotFoundError);
  });
});
