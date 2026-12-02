import { decodeJwt } from 'jose';
import { z } from 'zod';
import { ROLES, type Role } from './role';

/** What the BFF reads from the access token to route and greet: never an authorisation decision. */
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

const decodePayload = (token: string): unknown => {
  try {
    return decodeJwt(token);
  } catch {
    return undefined;
  }
};

/**
 * Decodes the claims of the session token without verifying its signature: the BFF does not hold
 * the API's secret, and the API verifies every call. A malformed or expired token is no session.
 */
export const readSessionClaims = (token: string, now: Date): SessionClaims | undefined => {
  const parsed = claimsSchema.safeParse(decodePayload(token));
  if (!parsed.success) {
    return undefined;
  }
  const expiresAt = new Date(parsed.data.exp * 1000);
  if (expiresAt.getTime() <= now.getTime()) {
    return undefined;
  }
  return { userId: parsed.data.sub, role: parsed.data.role, expiresAt };
};
