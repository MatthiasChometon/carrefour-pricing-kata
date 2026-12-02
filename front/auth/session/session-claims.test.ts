import { describe, expect, it } from 'vitest';
import { verifySessionClaims } from './session-claims';
import { signedToken, TEST_JWT_SECRET, unsecuredToken } from '../testing/session-token';

const NOW = new Date('2026-12-02T10:00:00Z');
const IN_FIFTEEN_MINUTES = NOW.getTime() / 1000 + 900;
const LIVE_CLAIMS = { sub: 'u-1', role: 'pricing_manager', exp: IN_FIFTEEN_MINUTES };

describe('verifySessionClaims', () => {
  it('reads the user id, the role and the expiry of a live token', async () => {
    const token = await signedToken(LIVE_CLAIMS);

    await expect(verifySessionClaims(token, TEST_JWT_SECRET, NOW)).resolves.toEqual({
      userId: 'u-1',
      role: 'pricing_manager',
      expiresAt: new Date('2026-12-02T10:15:00Z'),
    });
  });

  it.each([
    ['an expired token', () => signedToken({ ...LIVE_CLAIMS, exp: NOW.getTime() / 1000 })],
    ['a token signed with another key', () => signedToken(LIVE_CLAIMS, 'x'.repeat(40))],
    ['an unsigned alg:none token', () => Promise.resolve(unsecuredToken(LIVE_CLAIMS))],
    ['a token that is not a JWT', () => Promise.resolve('not-a-jwt')],
    ['an unknown role', () => signedToken({ ...LIVE_CLAIMS, role: 'admin' })],
    ['a token without expiry', () => signedToken({ sub: 'u-1', role: 'data_analyst' })],
  ])('treats %s as no session', async (_label, token) => {
    await expect(verifySessionClaims(await token(), TEST_JWT_SECRET, NOW)).resolves.toBeUndefined();
  });

  it('refuses a token whose payload was edited after signing', async () => {
    const [header, , signature] = (await signedToken(LIVE_CLAIMS)).split('.');
    const payload = Buffer.from(JSON.stringify({ ...LIVE_CLAIMS, role: 'data_analyst' })).toString(
      'base64url',
    );

    await expect(
      verifySessionClaims(`${header}.${payload}.${signature}`, TEST_JWT_SECRET, NOW),
    ).resolves.toBeUndefined();
  });
});
