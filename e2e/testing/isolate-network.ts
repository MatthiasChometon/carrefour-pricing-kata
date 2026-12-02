import type { BrowserContext } from '@playwright/test';

/**
 * Aborts every request leaving the stack under test (analytics, fonts, third-party widgets), so a
 * run neither depends on the Internet nor reaches a real service. Routes added afterwards (the
 * Turnstile stub) take precedence, as Playwright tries the most recent route first.
 */
export const isolateNetwork = async (context: BrowserContext, origin: string): Promise<void> => {
  await context.route(
    (url) => url.protocol.startsWith('http') && url.origin !== origin,
    (route) => route.abort('blockedbyclient'),
  );
};
