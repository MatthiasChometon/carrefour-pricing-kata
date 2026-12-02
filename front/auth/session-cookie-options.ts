export type SessionCookieOptions = {
  httpOnly: true;
  secure: boolean;
  sameSite: 'lax';
  path: '/';
  maxAge: number;
};

/**
 * Options of the session cookies (ADR 0008): invisible to JavaScript, sent on top-level
 * navigations but not on cross-site sub-requests, HTTPS-only in production, and gone when the
 * token expires.
 */
export const sessionCookieOptions = ({
  maxAgeSeconds,
  secure,
}: {
  maxAgeSeconds: number;
  secure: boolean;
}): SessionCookieOptions => ({
  httpOnly: true,
  secure,
  sameSite: 'lax',
  path: '/',
  maxAge: maxAgeSeconds,
});
