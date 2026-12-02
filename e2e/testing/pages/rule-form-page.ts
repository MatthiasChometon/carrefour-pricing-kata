import type { Locator, Page } from '@playwright/test';

/** What a spec fills in to create a percentage rule on a category. */
export type CategoryRuleDraft = {
  name: string;
  percentage: string;
  category: string;
  customers: string;
  /** `YYYY-MM-DDTHH:mm`, Paris time. */
  start: string;
  priority: string;
};

/** The rule form in English, to create (/en/rules/new) or edit (/en/rules/:id/edit) a rule. */
export type RuleFormPage = {
  heading: Locator;
  name: Locator;
  priority: Locator;
  formError: Locator;
  createButton: Locator;
  saveButton: Locator;
  gotoNew: () => Promise<void>;
  fieldError: (message: string) => Locator;
  fillCategoryRule: (draft: CategoryRuleDraft) => Promise<void>;
};

export const ruleFormPage = (page: Page): RuleFormPage => {
  const name = page.getByRole('textbox', { name: 'Name', exact: true });
  const priority = page.getByRole('textbox', { name: 'Priority' });
  return {
    heading: page.getByRole('heading', { level: 1 }),
    name,
    priority,
    // Next.js adds an empty route announcer with the same role.
    formError: page.getByRole('alert').filter({ hasText: /\S/ }),
    createButton: page.getByRole('button', { name: 'Create the draft' }),
    saveButton: page.getByRole('button', { name: 'Save the changes' }),
    gotoNew: async () => {
      await page.goto('/en/rules/new');
    },
    fieldError: (message) => page.getByRole('main').getByText(message, { exact: true }),
    fillCategoryRule: async (draft) => {
      await name.fill(draft.name);
      await page.getByRole('textbox', { name: 'Percentage off' }).fill(draft.percentage);
      await page.getByRole('radio', { name: 'One category' }).check();
      await page.getByRole('combobox', { name: 'Category' }).selectOption(draft.category);
      await page.getByRole('combobox', { name: 'Customers' }).selectOption(draft.customers);
      await page.getByRole('textbox', { name: 'Start' }).fill(draft.start);
      await priority.fill(draft.priority);
    },
  };
};
