import { DEMO_USERS, type Role } from '../testing/demo-users.ts';
import { expect, test } from '../testing/fixtures.ts';
import { storageStatePath } from '../testing/storage-state.ts';

for (const role of Object.keys(DEMO_USERS) as Role[]) {
  test.describe(`signed in as ${role}`, () => {
    test.use({ storageState: storageStatePath(role) });

    test('shows the shell with the role and the three sections', async ({ page, appShell }) => {
      await appShell.goHome();

      await expect(appShell.roleBadge(role)).toBeVisible();
      await expect(page.getByText(`Signed in as ${DEMO_USERS[role].email}`)).toBeVisible();
      await expect(appShell.mainNavigation.getByRole('listitem')).toHaveText([
        /Rules/,
        /Simulator/,
        /Reports/,
      ]);
    });
  });
}
