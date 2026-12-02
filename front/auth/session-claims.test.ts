import { describe, expect, it } from 'vitest';
import { readSessionClaims } from './session-claims';
import { unsignedToken } from './testing/unsigned-token';

const NOW = new Date('2026-12-02T10:00:00Z');
const IN_FIFTEEN_MINUTES = NOW.getTime() / 1000 + 900;

describe('readSessionClaims', () => {
  it('reads the user id, the role and the expiry of a live token', () => {
    const token = unsignedToken({ sub: 'u-1', role: 'pricing_manager', exp: IN_FIFTEEN_MINUTES });

    expect(readSessionClaims(token, NOW)).toEqual({
      userId: 'u-1',
      role: 'pricing_manager',
      expiresAt: new Date('2026-12-02T10:15:00Z'),
    });
  });

  it('treats an expired token as no session', () => {
    const token = unsignedToken({ sub: 'u-1', role: 'data_analyst', exp: NOW.getTime() / 1000 });

    expect(readSessionClaims(token, NOW)).toBeUndefined();
  });

  it.each([
    ['a token that is not a JWT', 'not-a-jwt'],
    ['an unknown role', unsignedToken({ sub: 'u-1', role: 'admin', exp: IN_FIFTEEN_MINUTES })],
    ['a token without expiry', unsignedToken({ sub: 'u-1', role: 'data_analyst' })],
  ])('treats %s as no session', (_label, token) => {
    expect(readSessionClaims(token, NOW)).toBeUndefined();
  });
});
