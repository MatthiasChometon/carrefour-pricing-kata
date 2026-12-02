import { describe, expect, it } from 'vitest';
import { trackLoginAttempt } from './login-attempt-tracker.ts';

describe('trackLoginAttempt', () => {
  it('keys on the client IP and the trimmed, lower-cased e-mail', () => {
    expect(trackLoginAttempt({ ip: '203.0.113.7', body: { email: '  Ana@Example.COM ' } })).toBe(
      '203.0.113.7|ana@example.com',
    );
  });

  it.each([
    ['no body', undefined],
    ['a body without e-mail', { password: 'x' }],
    ['a non-string e-mail', { email: 42 }],
  ])('falls back to an unknown e-mail for %s', (_label, body) => {
    expect(trackLoginAttempt({ ip: '203.0.113.7', body })).toBe('203.0.113.7|unknown');
  });
});
