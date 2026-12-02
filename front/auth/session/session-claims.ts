import { jwtVerify } from 'jose';
import { z } from 'zod';
import { ROLES, type Role } from '../role';
import {
  SESSION_TOKEN_ALGORITHM,
  SESSION_TOKEN_AUDIENCE,
  SESSION_TOKEN_ISSUER,
  SESSION_TOKEN_TYPE,
} from './session-token.constants';

/** What the BFF reads from the access token to route and greet; the API still checks every call. */
export type SessionClaims = {
  userId: string;
  role: Role;
  expiresAt: Date;
};

const claimsSchema = z.object({
  sub: z.string().min(1),
  role: z.enum(ROLES),
  exp: z.number().int().positive(),
});

const verifiedPayload = async (token: string, secret: string, now: Date): Promise<unknown> => {
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: [SESSION_TOKEN_ALGORITHM],
      issuer: SESSION_TOKEN_ISSUER,
      audience: SESSION_TOKEN_AUDIENCE,
      typ: SESSION_TOKEN_TYPE,
      requiredClaims: ['sub', 'exp'],
      currentDate: now,
    });
    return payload;
  } catch {
    return undefined;
  }
};

/**
 * Verifies the session token with the API's secret (HS256 only, so `alg: none` and forged
 * signatures fail) and reads its claims. A forged, malformed or expired token is no session.
 */
export const verifySessionClaims = async (
  token: string,
  secret: string,
  now: Date,
): Promise<SessionClaims | undefined> => {
  const parsed = claimsSchema.safeParse(await verifiedPayload(token, secret, now));
  if (!parsed.success) {
    return undefined;
  }
  return {
    userId: parsed.data.sub,
    role: parsed.data.role,
    expiresAt: new Date(parsed.data.exp * 1000),
  };
};
