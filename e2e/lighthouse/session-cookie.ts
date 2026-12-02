import { chromium } from '@playwright/test';
import { DEMO_USERS } from '../testing/demo-users.ts';
import { isolateNetwork } from '../testing/isolate-network.ts';
import { signInPage } from '../testing/pages/sign-in-page.ts';
import { stubTurnstile } from '../testing/turnstile-stub.ts';

/** Signs the pricing manager in through the real form and returns the `Cookie` header to replay. */
export const signedInCookieHeader = async (frontOrigin: string): Promise<string> => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ baseURL: frontOrigin });
    await isolateNetwork(context, frontOrigin);
    await stubTurnstile(context);
    const page = await context.newPage();
    const form = signInPage(page);
    await form.goto();
    await form.signInAs(DEMO_USERS.pricing_manager);
    await page.waitForURL(`${frontOrigin}/en`);
    const cookies = await context.cookies(frontOrigin);
    return cookies.map(({ name, value }) => `${name}=${value}`).join('; ');
  } finally {
    await browser.close();
  }
};
