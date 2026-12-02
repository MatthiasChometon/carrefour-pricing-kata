import type { Locator, Page } from '@playwright/test';

/** Paris days, both included: `YYYY-MM-DD`. */
export type ReportPeriod = { from: string; to: string };

/** The effectiveness dashboard in English (/en/reports). */
export type ReportsPage = {
  heading: Locator;
  periodSummary: Locator;
  refreshButton: Locator;
  segmentFilter: Locator;
  applyFilters: Locator;
  ranking: Locator;
  ruleCount: Locator;
  table: Locator;
  trend: Locator;
  goto: (period: ReportPeriod) => Promise<void>;
};

export const reportsPage = (page: Page): ReportsPage => {
  const filters = page.getByRole('form', { name: 'Report filters' });
  const perRule = page.getByRole('region', { name: 'Effectiveness per rule' });
  return {
    heading: page.getByRole('heading', { name: 'Rule effectiveness', level: 1 }),
    periodSummary: page.getByText(/^From .+, both included \(Paris time\)\.$/),
    refreshButton: page.getByRole('button', { name: 'Refresh the statistics' }),
    segmentFilter: filters.getByRole('combobox', { name: 'Customer segment' }),
    applyFilters: filters.getByRole('button', { name: 'Apply' }),
    ranking: page.getByRole('region', { name: 'Best and worst rules' }),
    ruleCount: perRule.getByRole('status'),
    table: perRule.getByRole('table', { name: 'Effectiveness of each rule over the period' }),
    trend: page.getByRole('region', { name: /^Trend of / }),
    goto: async ({ from, to }) => {
      await page.goto(`/en/reports?from=${from}&to=${to}`);
    },
  };
};
