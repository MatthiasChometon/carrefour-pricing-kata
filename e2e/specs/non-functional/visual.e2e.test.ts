import { expect, test } from '../../testing/fixtures.ts';
import { storageStatePath } from '../../testing/storage-state.ts';
import {
  COLOUR_SCHEMES,
  dynamicContent,
  freezeClock,
  SCREENSHOTS_PLATFORM,
  VIEWPORTS,
} from '../../testing/visual.ts';

/** Seeded data (back/db/seed), on the pinned seed calendar (e2e/stack/database/seed-calendar.constants.ts). */
const ACTIVE_RULE = { id: 1, name: 'Carte fidélité : -30 % sur le café' };
const COFFEE = 'Café en grains Carrefour Bio 1 kg';
const SEEDED_TUESDAY_MORNING = '2026-11-24T10:00';
const SEEDED_MONTH = { from: '2026-11-01', to: '2026-11-30' };

// Fonts and anti-aliasing differ between systems: baselines exist for the Docker image only.
test.skip(
  process.platform !== SCREENSHOTS_PLATFORM,
  'Visual baselines are Linux-only: run `pnpm e2e:docker` (docs/testing.md).',
);

for (const [device, viewport] of Object.entries(VIEWPORTS)) {
  for (const colorScheme of COLOUR_SCHEMES) {
    test.describe(`${device} ${colorScheme}`, { tag: '@visual' }, () => {
      test.use({ viewport, colorScheme });

      test.beforeEach(async ({ page }) => {
        await freezeClock(page);
      });

      test('sign-in page', async ({ page, signInPage }) => {
        await signInPage.goto();
        await expect(signInPage.submit).toBeEnabled();

        await expect(page).toHaveScreenshot(`sign-in-${device}-${colorScheme}.png`, {
          fullPage: true,
        });
      });

      test('sign-in page with an error', async ({ page, signInPage }) => {
        await signInPage.goto();
        // One e-mail per test: the per-account login throttler (5 a minute) must not answer instead.
        await signInPage.signInAs({
          email: `nobody-${device}-${colorScheme}@oneprice.example`,
          password: 'wrong-password',
        });
        await expect(signInPage.error).toHaveText('Invalid e-mail or password.');

        await expect(page).toHaveScreenshot(`sign-in-error-${device}-${colorScheme}.png`, {
          fullPage: true,
        });
      });

      test.describe('signed in', () => {
        test.use({ storageState: storageStatePath('pricing_manager') });

        test('home page', async ({ page, appShell }) => {
          await appShell.goHome();
          await expect(appShell.roleBadge('pricing_manager')).toBeVisible();
          // The theme menu loads after hydration behind a disabled placeholder: wait for the real one.
          await expect(appShell.themeToggle).toBeEnabled();

          await expect(page).toHaveScreenshot(`home-${device}-${colorScheme}.png`, {
            fullPage: true,
            mask: dynamicContent(page),
          });
        });

        test('rules list', async ({ page, rulesList }) => {
          // Active rules only: the drafts other specs create and delete meanwhile never show.
          await rulesList.goto('?status=active');
          await expect(rulesList.ruleLink(ACTIVE_RULE.name)).toBeVisible();

          await expect(page).toHaveScreenshot(`rules-${device}-${colorScheme}.png`, {
            fullPage: true,
            mask: dynamicContent(page),
          });
        });

        test('rule detail', async ({ page, ruleDetail }) => {
          await ruleDetail.goto(ACTIVE_RULE.id);
          await expect(ruleDetail.heading(ACTIVE_RULE.name)).toBeVisible();
          await expect(ruleDetail.editLink).toBeVisible();

          await expect(page).toHaveScreenshot(`rule-detail-${device}-${colorScheme}.png`, {
            fullPage: true,
            mask: dynamicContent(page),
          });
        });

        test('simulator with a priced basket', async ({ page, simulator }) => {
          await simulator.goto();
          await simulator.addProduct('caf', COFFEE);
          await simulator.quantityOf(COFFEE).fill('2');
          await simulator.segment.selectOption('Loyalty card holders');
          await simulator.instant.fill(SEEDED_TUESDAY_MORNING);
          await simulator.priceButton.click();
          await expect(simulator.result).toBeVisible();
          await expect(await simulator.basketTotal('To pay')).toHaveText('€12.03');

          await expect(page).toHaveScreenshot(`simulator-${device}-${colorScheme}.png`, {
            fullPage: true,
            mask: dynamicContent(page),
          });
        });

        test('reports', async ({ page, reports }) => {
          await reports.goto(SEEDED_MONTH);
          await expect(reports.heading).toBeVisible();
          await expect(reports.table.getByRole('row')).not.toHaveCount(0);

          await expect(page).toHaveScreenshot(`reports-${device}-${colorScheme}.png`, {
            fullPage: true,
            mask: dynamicContent(page),
          });
        });

        test('not-found page', async ({ page }) => {
          await page.goto('/fr/page-inconnue');
          await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible();

          await expect(page).toHaveScreenshot(`not-found-${device}-${colorScheme}.png`, {
            fullPage: true,
          });
        });
      });
    });
  }
}
