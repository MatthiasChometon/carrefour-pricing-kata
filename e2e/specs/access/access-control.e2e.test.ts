import { DEMO_USERS } from '../../testing/demo-users.ts';
import { expect, test } from '../../testing/fixtures.ts';
import { storageStatePath } from '../../testing/storage-state.ts';

const UNSAFE_NEXT = ['https://evil.example/phish', '//evil.example', '/%2F%2Fevil.example'];

test.describe('without a session', () => {
  test('sends a protected page to sign-in, then back to it once signed in', async ({ page }) => {
    await page.goto('/fr?tab=1');

    await expect(page).toHaveURL('/fr/sign-in?next=%2Ffr%3Ftab%3D1');
    await page.getByLabel('E-mail').fill(DEMO_USERS.pricing_manager.email);
    await page.getByLabel('Mot de passe').fill(DEMO_USERS.pricing_manager.password);
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(page).toHaveURL('/fr?tab=1');
    await expect(page.getByRole('heading', { name: 'Bienvenue sur OnePrice' })).toBeVisible();
  });

  test('never follows a next pointing off the site', async ({ page, signInPage }) => {
    // The form carries the destination the server kept (a hidden field has no role to query).
    const keptNext = page.locator('input[type="hidden"][name="next"]');
    for (const next of UNSAFE_NEXT) {
      await signInPage.goto(`?next=${encodeURIComponent(next)}`);
      await expect(keptNext, next).toHaveValue('/en');
    }

    await signInPage.signInAs(DEMO_USERS.data_analyst);

    await expect(page).toHaveURL('/en');
  });

  test('sends a path without a locale to its English page, then to sign-in', async ({
    page,
    signInPage,
  }) => {
    await page.goto('/');

    await expect(page).toHaveURL('/en/sign-in?next=%2Fen');
    await expect(signInPage.heading).toBeVisible();
  });

  test('drops a forged session cookie and asks to sign in', async ({
    page,
    baseURL,
    signInPage,
  }) => {
    await page
      .context()
      .addCookies([{ name: 'oneprice_session', value: 'forged.token.value', url: baseURL ?? '' }]);

    await page.goto('/en');

    await expect(signInPage.heading).toBeVisible();
    const names = (await page.context().cookies()).map((cookie) => cookie.name);
    expect(names).not.toContain('oneprice_session');
  });
});

test.describe('with a session', () => {
  test.use({ storageState: storageStatePath('pricing_manager') });

  test('skips the sign-in page and goes home', async ({ page, appShell }) => {
    await page.goto('/en/sign-in');

    await expect(page).toHaveURL('/en');
    await expect(appShell.banner).toBeVisible();
  });
});
