import { expect, test } from '../../testing/fixtures.ts';
import { storageStatePath } from '../../testing/storage-state.ts';
import {
  COLOUR_SCHEMES,
  dynamicContent,
  freezeClock,
  SCREENSHOTS_PLATFORM,
  VIEWPORTS,
} from '../../testing/visual.ts';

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
