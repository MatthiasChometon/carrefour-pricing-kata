import { expect, test } from '../testing/fixtures.ts';
import { storageStatePath } from '../testing/storage-state.ts';

/** A month of the seed's sales, as written (e2e/stack/database/seed-calendar.constants.ts). */
const NOVEMBER = { from: '2026-11-01', to: '2026-11-30' };

test.describe('as a data analyst', () => {
  test.use({ storageState: storageStatePath('data_analyst') });

  test('reads and filters the effectiveness of the rules', async ({ page, reports }) => {
    await reports.goto(NOVEMBER);
    await expect(reports.heading).toBeVisible();
    await expect(reports.periodSummary).toHaveText(
      'From Nov 1, 2026 to Nov 30, 2026, both included (Paris time).',
    );
    await expect(reports.refreshButton).toBeHidden();
    await expect(
      reports.ranking.getByRole('heading', { name: 'Top on Attributed revenue' }),
    ).toBeVisible();
    await expect(reports.table.getByRole('row')).not.toHaveCount(0);

    await reports.segmentFilter.selectOption('Loyalty card holders');
    await reports.applyFilters.click();
    await expect(page).toHaveURL(/[?&]segment=loyalty\b/);
    await expect(reports.segmentFilter).toHaveValue('loyalty');
    await expect(reports.table).toBeVisible();

    await reports.table
      .getByRole('link', { name: /^Show the trend of / })
      .first()
      .click();
    await expect(page).toHaveURL(/[?&]rule=\d+/);
    await expect(reports.trend.getByRole('figure')).toBeVisible();
    await expect(reports.trend.getByRole('group')).toContainText('Show the figures as a table');
  });
});

test.describe('as a pricing manager', () => {
  test.use({ storageState: storageStatePath('pricing_manager') });

  test('may refresh the daily statistics', async ({ reports }) => {
    await reports.goto(NOVEMBER);

    await expect(reports.heading).toBeVisible();
    await expect(reports.refreshButton).toBeEnabled();
  });
});
