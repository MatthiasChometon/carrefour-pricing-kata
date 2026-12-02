import { describe, expect, it } from 'vitest';
import { buildCsp } from './content-security-policy';

const directive = (policy: string, name: string): string | undefined =>
  policy.split('; ').find((entry) => entry.startsWith(`${name} `));

describe('buildCsp', () => {
  it('only runs scripts carrying the nonce, plus Turnstile', () => {
    const policy = buildCsp({ nonce: 'abc', isDev: false });

    expect(directive(policy, 'script-src')).toBe(
      "script-src 'self' 'nonce-abc' 'strict-dynamic' https://challenges.cloudflare.com",
    );
    expect(directive(policy, 'frame-src')).toBe('frame-src https://challenges.cloudflare.com');
  });

  it('forbids plugins, framing and foreign form targets, and upgrades HTTP in production', () => {
    const policy = buildCsp({ nonce: 'abc', isDev: false });

    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("form-action 'self'");
    expect(policy).toContain('upgrade-insecure-requests');
  });

  it('allows eval for the dev tooling only in development', () => {
    expect(buildCsp({ nonce: 'abc', isDev: true })).toContain("'unsafe-eval'");
    expect(buildCsp({ nonce: 'abc', isDev: false })).not.toContain("'unsafe-eval'");
  });

  it('lets the browser reach Sentry only when it is configured', () => {
    const withSentry = buildCsp({
      nonce: 'abc',
      isDev: false,
      sentryIngestOrigin: 'https://o1.ingest.sentry.io',
    });

    expect(directive(withSentry, 'connect-src')).toBe(
      "connect-src 'self' https://o1.ingest.sentry.io",
    );
    expect(directive(buildCsp({ nonce: 'abc', isDev: false }), 'connect-src')).toBe(
      "connect-src 'self'",
    );
  });
});
