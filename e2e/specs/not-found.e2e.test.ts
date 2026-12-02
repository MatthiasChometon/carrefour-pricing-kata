import { expect, test } from '../testing/fixtures.ts';
import { storageStatePath } from '../testing/storage-state.ts';

test.describe('signed in', () => {
  test.use({ storageState: storageStatePath('data_analyst') });

  test('shows a localised not-found page, kept out of search engines, with a way home', async ({
    page,
  }) => {
    await page.goto('/en/no-such-page');

    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();

    await page.getByRole('link', { name: 'Back to the home page' }).click();
    await expect(page).toHaveURL('/en');
  });

  test('answers in French under /fr', async ({ page }) => {
    await page.goto('/fr/page-inconnue');

    await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible();
  });

  // Known gap of L7: app/[locale]/loading.tsx streams the shell before notFound() runs, so the
  // status line is already 200 (a "soft 404"). Remove `fail` once the status is 404.
  test.fail('answers the HTTP status 404', async ({ page }) => {
    const response = await page.goto('/en/no-such-page');

    expect(response?.status()).toBe(404);
  });
});

test('sends an unknown page to sign-in when nobody is signed in', async ({ page, signInPage }) => {
  await page.goto('/en/no-such-page');

  await expect(signInPage.heading).toBeVisible();
});
