import { test as base } from '@playwright/test';
import { readStackSettings } from '../stack/stack-settings.ts';
import { expectNoAxeViolations } from './axe.ts';
import { isolateNetwork } from './isolate-network.ts';
import { appShell, type AppShell } from './pages/app-shell.ts';
import { homePage, type HomePage } from './pages/home-page.ts';
import { reportsPage, type ReportsPage } from './pages/reports-page.ts';
import { ruleDetailPage, type RuleDetailPage } from './pages/rule-detail-page.ts';
import { ruleFormPage, type RuleFormPage } from './pages/rule-form-page.ts';
import { rulesListPage, type RulesListPage } from './pages/rules-list-page.ts';
import { signInPage, type SignInPage } from './pages/sign-in-page.ts';
import { simulatorPage, type SimulatorPage } from './pages/simulator-page.ts';
import { stubTurnstile } from './turnstile-stub.ts';

type Options = {
  /** Scan the page a test ends on with axe (on by default; visual specs scan on their own). */
  scanEndPageWithAxe: boolean;
};

type Fixtures = {
  signInPage: SignInPage;
  appShell: AppShell;
  home: HomePage;
  rulesList: RulesListPage;
  ruleDetail: RuleDetailPage;
  ruleForm: RuleFormPage;
  simulator: SimulatorPage;
  reports: ReportsPage;
  endPageAxeScan: undefined;
};

const STACK_ORIGIN = readStackSettings().frontOrigin;

/**
 * Every spec imports `test` from here: the browser context only reaches the stack (Turnstile is a
 * local stub), page objects come ready, and the page each test ends on passes an axe scan.
 */
export const test = base.extend<Fixtures & Options>({
  scanEndPageWithAxe: [true, { option: true }],
  context: async ({ context }, use) => {
    await isolateNetwork(context, STACK_ORIGIN);
    await stubTurnstile(context);
    await use(context);
  },
  signInPage: async ({ page }, use) => {
    await use(signInPage(page));
  },
  appShell: async ({ page }, use) => {
    await use(appShell(page));
  },
  home: async ({ page }, use) => {
    await use(homePage(page));
  },
  rulesList: async ({ page }, use) => {
    await use(rulesListPage(page));
  },
  ruleDetail: async ({ page }, use) => {
    await use(ruleDetailPage(page));
  },
  ruleForm: async ({ page }, use) => {
    await use(ruleFormPage(page));
  },
  simulator: async ({ page }, use) => {
    await use(simulatorPage(page));
  },
  reports: async ({ page }, use) => {
    await use(reportsPage(page));
  },
  endPageAxeScan: [
    async ({ page, scanEndPageWithAxe }, use, testInfo) => {
      await use(undefined);
      const passed = testInfo.status === testInfo.expectedStatus && testInfo.status === 'passed';
      if (scanEndPageWithAxe && passed && page.url().startsWith(STACK_ORIGIN)) {
        await expectNoAxeViolations(page);
      }
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
