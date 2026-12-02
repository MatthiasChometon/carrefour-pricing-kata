import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { decideAccess } from '@/auth/access-decision';
import { verifySessionClaims } from '@/shared/session/session-claims';
import { SESSION_COOKIE, SESSION_EMAIL_COOKIE } from '@/shared/session/session-cookies.constants';
import { PATH_LOCALE_HEADER, pathLocale } from '@/shared/i18n/path-locale';
import { routing } from '@/shared/i18n/routing';
import { publicEnv } from '@/shared/env/public-env/public-env';
import { serverEnv } from '@/shared/env/server-env/server-env';
import { buildCsp } from '@/shared/security/csp/content-security-policy';
import { createNonce } from '@/shared/security/csp/create-nonce';
import { normalizeForwardedFor } from '@/shared/security/forwarded-for';
import { sentryIngestOrigin } from '@/shared/security/csp/sentry-ingest-origin';

const handleI18nRouting = createMiddleware(routing);

const INGEST_ORIGIN = sentryIngestOrigin(publicEnv.NEXT_PUBLIC_SENTRY_DSN);

/**
 * Runs before every page: a fresh CSP nonce, the client address the app may trust, the sign-in
 * gate (a verified token only), then next-intl's locale routing. The nonce travels to the render
 * through the request headers (`x-nonce`).
 */
const proxy = async (request: NextRequest): Promise<NextResponse> => {
  const env = serverEnv();
  const nonce = createNonce();
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === 'development',
    ...(INGEST_ORIGIN === undefined ? {} : { sentryIngestOrigin: INGEST_ORIGIN }),
  });

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const hasSession =
    token !== undefined &&
    (await verifySessionClaims(token, env.JWT_SECRET, new Date())) !== undefined;
  const decision = decideAccess({
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    hasSession,
  });

  let response: NextResponse;
  if (decision.kind === 'redirect') {
    response = NextResponse.redirect(new URL(decision.to, request.url));
  } else {
    normalizeForwardedFor(request.headers, env.TRUSTED_PROXY_HOPS);
    request.headers.set('x-nonce', nonce);
    request.headers.set('content-security-policy', csp);
    // Never trusted from the client: always the locale of the path, or nothing.
    request.headers.delete(PATH_LOCALE_HEADER);
    const locale = pathLocale(request.nextUrl.pathname);
    if (locale !== undefined) {
      request.headers.set(PATH_LOCALE_HEADER, locale);
    }
    response = handleI18nRouting(request);
  }

  if (token !== undefined && !hasSession) {
    // A forged or expired token is useless: drop it rather than send it on every request.
    response.cookies.delete(SESSION_COOKIE);
    response.cookies.delete(SESSION_EMAIL_COOKIE);
  }
  response.headers.set('content-security-policy', csp);
  return response;
};

export default proxy;

export const config = {
  // Pages only: no Next.js internals, no file with an extension.
  matcher: '/((?!_next|_vercel|.*\\..*).*)',
};
