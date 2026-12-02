import { expectNoAxeViolations } from '../../testing/axe.ts';
import { expect, test } from '../../testing/fixtures.ts';
import { storageStatePath } from '../../testing/storage-state.ts';

// The fixture already scans the page every test ends on; this spec walks each page in both
// colour schemes and both languages, including states a behaviour spec does not end on.
test.use({ scanEndPageWithAxe: false });

const COLOUR_SCHEMES = ['light', 'dark'] as const;

for (const colorScheme of COLOUR_SCHEMES) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme });

    test('sign-in pages pass WCAG 2.2 AA', async ({ page, signInPage }) => {
      for (const path of ['/en/sign-in', '/fr/sign-in', '/en/sign-in?expired=1']) {
        await page.goto(path);
        // Scan the settled form: no submission pending, the button at its resting colours.
        await expect(page.getByRole('button', { name: /^(Sign in|Se connecter)$/ })).toBeEnabled();
        await expectNoAxeViolations(page);
      }

      await signInPage.goto();
      await signInPage.signInAs({ email: 'nobody@oneprice.example', password: 'wrong-password' });
      await expect(signInPage.error).toBeVisible();
      await expect(signInPage.submit).toBeEnabled();
      await expectNoAxeViolations(page);
    });

    test.describe('signed in', () => {
      test.use({ storageState: storageStatePath('pricing_manager') });

      test('home, French home and not-found pages pass WCAG 2.2 AA', async ({ page }) => {
        for (const path of ['/en', '/fr', '/en/no-such-page']) {
          await page.goto(path);
          await expect(page.getByRole('main')).toBeVisible();
          await expectNoAxeViolations(page);
        }
      });

      test('the open theme menu passes WCAG 2.2 AA', async ({ page, appShell }) => {
        await appShell.goHome();
        await appShell.themeToggle.click();
        await expect(page.getByRole('menu')).toBeVisible();

        // Radix's hideOthers() sets aria-hidden on everything outside the open menu, focusable
        // links and buttons included, while the menu traps the focus: they cannot be reached until
        // it closes, so aria-hidden-focus is a false positive here. Every other rule still applies.
        await expectNoAxeViolations(page, { disableRules: ['aria-hidden-focus'] });
      });
    });
  });
}
