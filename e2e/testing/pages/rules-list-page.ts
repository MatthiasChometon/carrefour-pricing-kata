import type { Locator, Page } from '@playwright/test';

export type RuleColumn = 'Name' | 'Validity (Paris time)' | 'Priority' | 'Last change';

/** The rules list in English (/en/rules): filters, sortable table and pages, all kept in the URL. */
export type RulesListPage = {
  heading: Locator;
  newRuleLink: Locator;
  statusFilter: Locator;
  applyFilters: Locator;
  resultCount: Locator;
  table: Locator;
  pages: Locator;
  goto: (query?: string) => Promise<void>;
  sortBy: (column: RuleColumn) => Promise<void>;
  ruleLink: (name: string) => Locator;
};

export const rulesListPage = (page: Page): RulesListPage => {
  const filters = page.getByRole('form', { name: 'Filter the rules' });
  const table = page.getByRole('table', { name: /^Pricing rules, sorted by / });
  return {
    heading: page.getByRole('heading', { name: 'Pricing rules', level: 1 }),
    newRuleLink: page.getByRole('main').getByRole('link', { name: 'New rule' }),
    statusFilter: filters.getByRole('combobox', { name: 'Status' }),
    applyFilters: filters.getByRole('button', { name: 'Apply' }),
    resultCount: page.getByRole('status').filter({ hasText: /^\d+ rules?$/ }),
    table,
    pages: page.getByRole('navigation', { name: 'Pages' }),
    goto: async (query = '') => {
      await page.goto(`/en/rules${query}`);
    },
    sortBy: async (column) => {
      await table.getByRole('columnheader').getByRole('link', { name: column }).click();
    },
    ruleLink: (name) => table.getByRole('link', { name, exact: true }),
  };
};
