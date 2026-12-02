import { expect, test } from '../../testing/fixtures.ts';
import { homePage } from '../../testing/pages/home-page.ts';
import { signInPage } from '../../testing/pages/sign-in-page.ts';
import { storageStatePath } from '../../testing/storage-state.ts';

test('serves the sign-in page in French under /fr', async ({ page }) => {
  const form = signInPage(page, 'fr');
  await form.goto();

  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(form.heading).toBeVisible();
  await expect(form.password).toBeVisible();
});

test.describe('signed in', () => {
  test.use({ storageState: storageStatePath('pricing_manager') });

  test('switches the same page to French and marks the current language', async ({
    page,
    appShell,
  }) => {
    await appShell.goHome();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await appShell.switchToFrench();

    await expect(page).toHaveURL('/fr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(homePage(page, 'fr').heading).toBeVisible();
    const language = page.getByRole('navigation', { name: 'Langue' });
    await expect(language.getByRole('link', { name: 'Français' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await expect(page.getByRole('button', { name: 'Se déconnecter' })).toBeVisible();
  });
});
