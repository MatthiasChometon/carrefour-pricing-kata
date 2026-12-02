import { expect, test } from '../../testing/fixtures.ts';
import { storageStatePath } from '../../testing/storage-state.ts';

test.use({ storageState: storageStatePath('pricing_manager') });

const CLASS_WHEN_MAIN_PARSED = '__e2eClassWhenMainParsed';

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
  // The closing menu keeps the rest of the page aria-hidden until it unmounts: the end-of-test
  // accessibility scan must see the page as the user gets it back.
  await expect(page.getByRole('menu')).toBeHidden();
  await expect(appShell.main).toBeVisible();
});

test('applies the dark theme before the first paint, without a flash', async ({
  page,
  appShell,
}) => {
  await appShell.goHome();
  await appShell.chooseTheme('Dark');

  // Records the class of <html> as soon as the parser inserts <main>: React cannot have hydrated
  // yet, so a class present then was set by the inline script the CSP nonce allows.
  await page.addInitScript((key: string) => {
    new MutationObserver((_records, observer) => {
      if (document.querySelector('main') !== null) {
        Reflect.set(window, key, document.documentElement.className);
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  }, CLASS_WHEN_MAIN_PARSED);

  await page.goto('/en');

  const classBeforeHydration = await page.evaluate(
    (key: string): unknown => Reflect.get(window, key),
    CLASS_WHEN_MAIN_PARSED,
  );
  expect(classBeforeHydration).toMatch(/\bdark\b/);
});
