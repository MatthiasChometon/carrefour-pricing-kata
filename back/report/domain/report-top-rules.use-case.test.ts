import { describe, expect, it } from 'vitest';
import { InMemoryRuleReportReader } from '../testing/in-memory-rule-report-reader.ts';
import { reportClock } from '../testing/report-clock.ts';
import { buildRuleEffectiveness } from '../testing/rule-effectiveness.builder.ts';
import { ReportTopRules } from './report-top-rules.use-case.ts';

describe('ReportTopRules', () => {
  it('ranks the best and the worst rules on the metric', async () => {
    // Arrange
    const rules = [
      buildRuleEffectiveness({ ruleId: 1, usageRate: 0.2 }),
      buildRuleEffectiveness({ ruleId: 2, usageRate: 0.5 }),
      buildRuleEffectiveness({ ruleId: 3, usageRate: 0 }),
      buildRuleEffectiveness({ ruleId: 4, usageRate: null }),
    ];
    const useCase = new ReportTopRules(new InMemoryRuleReportReader(rules), reportClock);

    // Act
    const ranking = await useCase.execute({ metric: 'usage', limit: 2 });

    // Assert
    expect(ranking.metric).toBe('usage');
    expect(ranking.top.map((rule) => rule.ruleId)).toEqual([2, 1]);
    expect(ranking.flop.map((rule) => rule.ruleId)).toEqual([3, 1]);
  });

  it('asks one page of `limit` rules per list over the same period', async () => {
    // Arrange
    const reader = new InMemoryRuleReportReader();

    // Act
    const ranking = await new ReportTopRules(reader, reportClock).execute({
      metric: 'discount',
      limit: 7,
    });

    // Assert
    expect(reader.effectivenessQueries).toEqual([
      { period: ranking.period, sort: 'discount', order: 'desc', page: 1, pageSize: 7 },
      { period: ranking.period, sort: 'discount', order: 'asc', page: 1, pageSize: 7 },
    ]);
  });
});
