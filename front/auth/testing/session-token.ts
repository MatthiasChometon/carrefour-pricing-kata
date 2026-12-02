import { SignJWT } from 'jose';
import {
  SESSION_TOKEN_ALGORITHM,
  SESSION_TOKEN_AUDIENCE,
  SESSION_TOKEN_ISSUER,
  SESSION_TOKEN_TYPE,
} from '../session/session-token.constants';

export const TEST_JWT_SECRET = 'a-test-secret-of-at-least-32-characters';

const base64Url = (value: object): string =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

/** A token signed like the API signs them, with the given claims and secret. */
export const signedToken = async (
  claims: Record<string, unknown>,
  secret: string = TEST_JWT_SECRET,
): Promise<string> =>
  new SignJWT(claims)
    .setProtectedHeader({ alg: SESSION_TOKEN_ALGORITHM, typ: SESSION_TOKEN_TYPE })
    .setIssuer(SESSION_TOKEN_ISSUER)
    .setAudience(SESSION_TOKEN_AUDIENCE)
    .sign(new TextEncoder().encode(secret));

/** A forged token that claims no signature is needed (`alg: none`). */
export const unsecuredToken = (claims: Record<string, unknown>): string =>
  `${base64Url({ alg: 'none', typ: SESSION_TOKEN_TYPE })}.${base64Url({
    iss: SESSION_TOKEN_ISSUER,
    aud: SESSION_TOKEN_AUDIENCE,
    ...claims,
  })}.`;
