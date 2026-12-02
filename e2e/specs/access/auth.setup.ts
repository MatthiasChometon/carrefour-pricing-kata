import { DEMO_USERS } from '../../testing/demo-users.ts';
import { expect, test as setup } from '../../testing/fixtures.ts';
import { storageStatePath } from '../../testing/storage-state.ts';

// Each role signs in once through the real form; specs start from the saved cookies.
for (const user of Object.values(DEMO_USERS)) {
  setup(`signs in as ${user.role}`, async ({ page, signInPage, appShell }) => {
    await signInPage.goto();
    await signInPage.signInAs(user);

    await expect(appShell.roleBadge(user.role)).toBeVisible();
    await page.context().storageState({ path: storageStatePath(user.role) });
  });
}
