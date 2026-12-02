import { DEMO_USERS } from '../../testing/demo-users.ts';
import { expect, test } from '../../testing/fixtures.ts';
import {
  expectInteractionWithinBudget,
  recordInteractions,
} from '../../testing/interaction-latency.ts';
import { storageStatePath } from '../../testing/storage-state.ts';

// Lighthouse measures loading (LCP, CLS); INP needs real interactions, so they are measured here.
test('answers typing in the sign-in form within the INP budget', async ({ page, signInPage }) => {
  await recordInteractions(page);
  await signInPage.goto();

  await signInPage.email.pressSequentially(DEMO_USERS.pricing_manager.email);
  await signInPage.password.pressSequentially('a-password');

  await expect(signInPage.password).toHaveValue('a-password');
  await expectInteractionWithinBudget(page);
});

test.describe('signed in', () => {
  test.use({ storageState: storageStatePath('pricing_manager') });

  test('answers the theme menu and a theme change within the INP budget', async ({
    page,
    appShell,
  }) => {
    await recordInteractions(page);
    await appShell.goHome();

    await appShell.chooseTheme('Dark');

    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expectInteractionWithinBudget(page);
  });
});
