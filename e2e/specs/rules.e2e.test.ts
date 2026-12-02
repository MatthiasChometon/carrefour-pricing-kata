import { expect, test } from '../testing/fixtures.ts';
import { futureDateTime } from '../testing/future-date-time.ts';
import { storageStatePath } from '../testing/storage-state.ts';
import { uniqueName } from '../testing/unique-name.ts';

/** Seeded rules (back/db/seed): an active one and a draft. */
const ACTIVE_RULE = { id: 1, name: 'Carte fidélité : -30 % sur le café' };
const DRAFT_RULE = { id: 30, name: 'Pass : -50 % sur les boissons (brouillon)' };

test.describe('as a pricing manager', () => {
  test.use({ storageState: storageStatePath('pricing_manager') });

  test('filters, sorts and pages the rules, all kept in the URL', async ({ page, rulesList }) => {
    await rulesList.goto();
    await expect(rulesList.heading).toBeVisible();
    await expect(rulesList.newRuleLink).toBeVisible();

    await rulesList.pages.getByRole('link', { name: 'Next' }).click();
    await expect(page).toHaveURL(/[?&]page=2\b/);
    await expect(rulesList.pages).toContainText('Page 2 of');

    await rulesList.statusFilter.selectOption('Active');
    await rulesList.applyFilters.click();
    await expect(page).toHaveURL(/[?&]status=active\b/);
    await expect(rulesList.ruleLink(ACTIVE_RULE.name)).toBeVisible();
    await expect(rulesList.ruleLink(DRAFT_RULE.name)).toBeHidden();

    await rulesList.sortBy('Name');
    await expect(page).toHaveURL(/[?&]sort=name\b/);
    await expect(rulesList.table).toHaveAccessibleName('Pricing rules, sorted by Name, ascending');

    await page.reload();
    await expect(rulesList.statusFilter).toHaveValue('active');
    await expect(rulesList.table).toHaveAccessibleName('Pricing rules, sorted by Name, ascending');
  });

  test('opens an active rule with the actions its status allows', async ({
    rulesList,
    ruleDetail,
  }) => {
    await rulesList.goto('?status=active');
    await rulesList.ruleLink(ACTIVE_RULE.name).click();

    await expect(ruleDetail.heading(ACTIVE_RULE.name)).toBeVisible();
    await expect(await ruleDetail.field('Customers')).toHaveText('Loyalty card holders');
    await expect(ruleDetail.editLink).toBeVisible();
    await expect(ruleDetail.actions.getByRole('button')).toHaveText(['Archive']);
  });

  test('creates a draft, edits it and deletes it', async ({
    page,
    ruleForm,
    ruleDetail,
  }, testInfo) => {
    const name = uniqueName('E2E draft', testInfo);
    await ruleForm.gotoNew();
    await expect(ruleForm.heading).toHaveText('New pricing rule');

    await ruleForm.createButton.click();
    await expect(ruleForm.formError).toHaveText('Some fields need a correction.');
    await expect(ruleForm.fieldError('Enter a name.')).toBeVisible();
    await expect(ruleForm.name).toHaveAttribute('aria-invalid', 'true');

    await ruleForm.fillCategoryRule({
      name,
      percentage: '15',
      category: 'Fromages',
      customers: 'Loyalty card holders',
      start: futureDateTime(30, '08:00'),
      priority: '12',
    });
    await ruleForm.createButton.click();
    await expect(page.getByText('Draft created.')).toBeVisible();
    await expect(ruleDetail.heading(name)).toBeVisible();
    await expect(await ruleDetail.field('Target')).toHaveText('Category: Fromages');
    await expect(await ruleDetail.field('Priority')).toHaveText('12');

    await ruleDetail.editLink.click();
    await expect(ruleForm.heading).toHaveText(`Edit “${name}”`);
    await ruleForm.priority.fill('7');
    await ruleForm.saveButton.click();
    await expect(page.getByText('Changes saved.')).toBeVisible();
    await expect(ruleDetail.heading(name)).toBeVisible();
    await expect(await ruleDetail.field('Priority')).toHaveText('7');

    await ruleDetail.confirm('Delete');
    await expect(page.getByText('Draft deleted.')).toBeVisible();
    await expect(page).toHaveURL(/\/en\/rules$/);
  });
});

test.describe('as a data analyst', () => {
  test.use({ storageState: storageStatePath('data_analyst') });

  test('reads the rules without any write control', async ({ appShell, rulesList, ruleDetail }) => {
    await rulesList.goto();
    await expect(rulesList.table).toBeVisible();
    await expect(rulesList.newRuleLink).toBeHidden();
    await expect(appShell.mainNavigation.getByRole('link', { name: 'New rule' })).toBeHidden();

    await rulesList.ruleLink(ACTIVE_RULE.name).click();
    await expect(ruleDetail.heading(ACTIVE_RULE.name)).toBeVisible();
    await expect(ruleDetail.readOnlyNotice).toBeVisible();
    await expect(ruleDetail.editLink).toBeHidden();
    await expect(ruleDetail.actions.getByRole('button')).toHaveCount(0);
  });

  test('is sent back from the write screens', async ({ page, ruleDetail }) => {
    await page.goto('/en/rules/new');
    await expect(page).toHaveURL(/\/en\/rules$/);

    await page.goto(`/en/rules/${DRAFT_RULE.id}/edit`);
    await expect(page).toHaveURL(new RegExp(`/en/rules/${DRAFT_RULE.id}$`));
    await expect(ruleDetail.heading(DRAFT_RULE.name)).toBeVisible();
  });
});
