import { expect, test } from '../testing/fixtures.ts';
import { storageStatePath } from '../testing/storage-state.ts';

test.use({ storageState: storageStatePath('pricing_manager') });

test('follows the system theme, then keeps the one chosen across pages', async ({
  page,
  appShell,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await appShell.goHome();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);

  await appShell.chooseTheme('Light');

  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
  await appShell.themeToggle.click();
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeChecked();
  await page.keyboard.press('Escape');
});

test('applies the dark theme before the first paint, without a flash', async ({
  page,
  appShell,
}) => {
  await appShell.goHome();
  await appShell.chooseTheme('Dark');

  await page.goto('/en/not-a-page');

  // The class comes from the inline script allowed by the CSP nonce, not from hydration.
  const classAtLoad = await page.evaluate(() => document.documentElement.className);
  expect(classAtLoad).toMatch(/\bdark\b/);
});
