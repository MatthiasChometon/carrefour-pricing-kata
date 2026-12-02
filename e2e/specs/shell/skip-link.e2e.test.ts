import { expect, test } from '../../testing/fixtures.ts';
import { storageStatePath } from '../../testing/storage-state.ts';

test.use({ storageState: storageStatePath('pricing_manager') });

test('offers a skip link as the first stop of the keyboard, leading to the main content', async ({
  page,
  appShell,
}) => {
  await appShell.goHome();

  await page.keyboard.press('Tab');
  await expect(appShell.skipLink).toBeFocused();
  await expect(appShell.skipLink).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/en#main');
  await expect(appShell.main).toBeFocused();
});
