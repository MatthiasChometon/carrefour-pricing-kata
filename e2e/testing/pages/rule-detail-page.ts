import type { Locator, Page } from '@playwright/test';
import { definitionOf } from './definition-of.ts';

export type RuleAction = 'Activate' | 'Archive' | 'Delete';

/** One rule's page in English (/en/rules/:id): its fields and, for a writer, its actions. */
export type RuleDetailPage = {
  heading: (name: string) => Locator;
  actions: Locator;
  editLink: Locator;
  readOnlyNotice: Locator;
  goto: (id: number) => Promise<void>;
  /** The value of a fact of the rule ("Customers", "Priority"...), once the rule is shown. */
  field: (term: string) => Promise<Locator>;
  /** Runs a status action through its confirmation dialog. */
  confirm: (action: RuleAction) => Promise<void>;
};

export const ruleDetailPage = (page: Page): RuleDetailPage => {
  const actions = page.getByRole('region', { name: 'Rule actions' });
  return {
    heading: (name) => page.getByRole('heading', { name, exact: true, level: 1 }),
    actions,
    editLink: actions.getByRole('link', { name: 'Edit' }),
    readOnlyNotice: page.getByText(
      'You can read the rules; only a pricing manager can change them.',
    ),
    goto: async (id) => {
      await page.goto(`/en/rules/${id}`);
    },
    field: (term) => definitionOf(page.getByRole('main'), term),
    confirm: async (action) => {
      await actions.getByRole('button', { name: action }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: action }).click();
    },
  };
};
