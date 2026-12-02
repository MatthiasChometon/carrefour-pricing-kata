import { expect, test } from '../../testing/fixtures.ts';
import { storageStatePath } from '../../testing/storage-state.ts';

test.use({ storageState: storageStatePath('data_analyst') });

test('signs out, forgets the session and keeps protected pages closed', async ({
  page,
  appShell,
  signInPage,
}) => {
  await appShell.goHome();

  await appShell.signOut();

  await expect(page).toHaveURL('/en/sign-in');
  await expect(signInPage.heading).toBeVisible();
  const names = (await page.context().cookies()).map((cookie) => cookie.name);
  expect(names).not.toContain('oneprice_session');
  await page.goBack();
  // The home page in the history is requested again and redirected: wait for that navigation.
  await expect(page).toHaveURL(/\/en\/sign-in\?next=/);
  await expect(signInPage.heading).toBeVisible();
});
