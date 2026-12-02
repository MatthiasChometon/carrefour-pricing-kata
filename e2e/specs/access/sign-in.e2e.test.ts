import { DEMO_USERS } from '../../testing/demo-users.ts';
import { expect, test } from '../../testing/fixtures.ts';

// The API allows 5 attempts per minute per account and 20 per client IP, the latter shared by the
// whole suite (every browser signs in from 127.0.0.1): each spec signs in sparingly.
test.describe('sign-in', () => {
  test('signs a pricing manager in, home page first, token out of reach of scripts', async ({
    page,
    signInPage,
    appShell,
  }) => {
    await signInPage.goto();

    await signInPage.signInAs(DEMO_USERS.pricing_manager);

    await expect(page).toHaveURL('/en');
    await expect(page.getByRole('heading', { name: 'Welcome to OnePrice' })).toBeVisible();
    await expect(page.getByText('Signed in as manager@oneprice.example')).toBeVisible();
    await expect(appShell.roleBadge('pricing_manager')).toBeVisible();
    const session = (await page.context().cookies()).find(
      (cookie) => cookie.name === 'oneprice_session',
    );
    // Secure, as in production: Chromium keeps it over http://127.0.0.1, a secure context.
    expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax', path: '/' });
    expect(await page.evaluate(() => document.cookie)).not.toContain('oneprice_session');
  });

  test('refuses a wrong password, says why and marks both fields invalid', async ({
    page,
    signInPage,
  }) => {
    await signInPage.goto();

    await signInPage.signInAs({
      email: DEMO_USERS.data_analyst.email,
      password: 'not-the-password',
    });

    await expect(signInPage.error).toHaveText('Invalid e-mail or password.');
    await expect(page).toHaveURL(/\/en\/sign-in/);
    await expect(signInPage.email).toHaveAttribute('aria-invalid', 'true');
    await expect(signInPage.password).toHaveAttribute('aria-invalid', 'true');
    await expect(signInPage.email).toHaveValue(DEMO_USERS.data_analyst.email);
    const names = (await page.context().cookies()).map((cookie) => cookie.name);
    expect(names).not.toContain('oneprice_session');
  });
});
