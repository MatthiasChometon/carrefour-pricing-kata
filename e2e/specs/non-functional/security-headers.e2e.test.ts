import { expect, test } from '../../testing/fixtures.ts';

const NONCE_SOURCE = /'nonce-([A-Za-z0-9+/=_-]+)'/;

const scriptNonce = (csp: string): string => {
  const nonce = NONCE_SOURCE.exec(csp)?.[1];
  if (nonce === undefined) throw new Error(`No nonce in script-src: ${csp}`);
  return nonce;
};

test('sends the hardening headers with every page', async ({ page }) => {
  const response = await page.goto('/en/sign-in');
  const headers = response?.headers() ?? {};

  expect(headers).toMatchObject({
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'x-frame-options': 'DENY',
    'cross-origin-opener-policy': 'same-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'strict-transport-security': 'max-age=63072000; includeSubDomains',
  });
  expect(headers['x-powered-by']).toBeUndefined();
});

test('locks scripts to a nonce that changes on every request', async ({ page }) => {
  const first = (await page.goto('/en/sign-in'))?.headers()['content-security-policy'] ?? '';
  const second = (await page.reload())?.headers()['content-security-policy'] ?? '';

  for (const directive of [
    "default-src 'self'",
    "'strict-dynamic'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ]) {
    expect(second).toContain(directive);
  }
  expect(second).not.toContain("'unsafe-eval'");
  expect(scriptNonce(first)).not.toBe(scriptNonce(second));
});

test('gives the nonce to every script the server renders, and runs no script without it', async ({
  page,
}) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations.push(message.text());
  });
  const csp = (await page.goto('/en/sign-in'))?.headers()['content-security-policy'] ?? '';
  const nonce = scriptNonce(csp);

  // `nonce` reads back empty once the page is parsed; the IDL property keeps the value.
  const nonces = await page.evaluate(() =>
    Array.from(document.scripts, (script) => (script.src === '' ? script.nonce : 'external')),
  );
  expect(nonces.filter((value) => value !== 'external')).not.toHaveLength(0);
  expect(nonces.filter((value) => value !== 'external' && value !== nonce)).toEqual([]);
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  expect(violations).toEqual([]);
});
