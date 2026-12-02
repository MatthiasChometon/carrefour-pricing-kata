import 'server-only';
import { cookies } from 'next/headers';
import { serverEnv } from '@/shared/env/server-env/server-env';
import { verifySessionClaims, type SessionClaims } from './session-claims';
import { sessionCookieOptions } from './session-cookie-options';
import { SESSION_COOKIE, SESSION_EMAIL_COOKIE } from './session-cookies.constants';

export type Session = SessionClaims & {
  accessToken: string;
  email: string;
};

/** The signed-in user of this request, or undefined when the token is missing, forged or expired. */
export const getSession = async (): Promise<Session | undefined> => {
  const jar = await cookies();
  const accessToken = jar.get(SESSION_COOKIE)?.value;
  if (accessToken === undefined) {
    return undefined;
  }
  const claims = await verifySessionClaims(accessToken, serverEnv().JWT_SECRET, new Date());
  return claims === undefined
    ? undefined
    : { ...claims, accessToken, email: jar.get(SESSION_EMAIL_COOKIE)?.value ?? '' };
};

/** Stores a fresh token; only callable from a Server Action or a Route Handler. */
export const saveSession = async ({
  accessToken,
  expiresInSeconds,
  email,
}: {
  accessToken: string;
  expiresInSeconds: number;
  email: string;
}): Promise<void> => {
  const jar = await cookies();
  const options = sessionCookieOptions({
    maxAgeSeconds: expiresInSeconds,
    secure: serverEnv().NODE_ENV === 'production',
  });
  jar.set(SESSION_COOKIE, accessToken, options);
  jar.set(SESSION_EMAIL_COOKIE, email, options);
};

/** Forgets the session; only callable from a Server Action or a Route Handler. */
export const clearSession = async (): Promise<void> => {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(SESSION_EMAIL_COOKIE);
};
