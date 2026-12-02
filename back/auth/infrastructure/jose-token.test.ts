import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { JoseTokenIssuer } from './jose-token-issuer.ts';
import { JoseTokenVerifier } from './jose-token-verifier.ts';

const SECRET = 'a-test-secret-that-is-long-enough-for-hs256';

const signWith = (
  claims: Record<string, unknown>,
  configure: (jwt: SignJWT) => SignJWT,
  typ = 'JWT',
): Promise<string> =>
  configure(
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'HS256', typ })
      .setSubject('42')
      .setIssuer('oneprice-api')
      .setAudience('oneprice-api')
      .setIssuedAt(),
  ).sign(new TextEncoder().encode(SECRET));

describe('JWT issuer and verifier', () => {
  const issuer = new JoseTokenIssuer(SECRET, 900);
  const verifier = new JoseTokenVerifier(SECRET);

  it('round-trips the user id and role', async () => {
    const { token, expiresInSeconds } = await issuer.issue({ id: '42', role: 'data_analyst' });

    await expect(verifier.verify(token)).resolves.toEqual({ id: '42', role: 'data_analyst' });
    expect(expiresInSeconds).toBe(900);
  });

  it('rejects a token signed with another secret', async () => {
    const otherIssuer = new JoseTokenIssuer(`${SECRET}-other`, 900);
    const { token } = await otherIssuer.issue({ id: '42', role: 'pricing_manager' });

    await expect(verifier.verify(token)).resolves.toBeUndefined();
  });

  it('rejects a token whose payload was tampered with', async () => {
    const { token } = await issuer.issue({ id: '42', role: 'data_analyst' });
    const [header, , signature] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ sub: '42', role: 'pricing_manager' })).toString(
      'base64url',
    );

    await expect(verifier.verify(`${String(header)}.${forged}.${String(signature)}`)).resolves.toBe(
      undefined,
    );
  });

  it('rejects an expired token', async () => {
    const token = await signWith({ role: 'data_analyst' }, (jwt) =>
      jwt.setExpirationTime(Math.floor(Date.now() / 1000) - 60),
    );

    await expect(verifier.verify(token)).resolves.toBeUndefined();
  });

  it('rejects a token with an unknown role', async () => {
    const token = await signWith({ role: 'admin' }, (jwt) => jwt.setExpirationTime('5m'));

    await expect(verifier.verify(token)).resolves.toBeUndefined();
  });

  it('rejects a token of another type signed with the same key', async () => {
    const token = await signWith(
      { role: 'data_analyst' },
      (jwt) => jwt.setExpirationTime('5m'),
      'at+jwt',
    );

    await expect(verifier.verify(token)).resolves.toBeUndefined();
  });

  it('rejects an unsigned token', async () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: '42', role: 'pricing_manager' })).toString(
      'base64url',
    );

    await expect(verifier.verify(`${header}.${payload}.`)).resolves.toBeUndefined();
  });
});
