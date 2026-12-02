import { hasLocale } from 'next-intl';
import { NextResponse, type NextRequest } from 'next/server';
import { clearSession } from '@/shared/session/session';
import { routing } from '@/shared/i18n/routing';

/**
 * Where a refused token ends up: Server Components cannot delete cookies, so they redirect here,
 * and this handler forgets the session before showing the sign-in page with a notice.
 *
 * Trade-off: a GET that signs out is open to logout CSRF (another site can link here and end the
 * session). Accepted: it only clears cookies and redirects to sign-in, nothing else changes, and
 * `safeNextPath` never sends anyone here after signing in. The real sign-out is a Server Action.
 */
export const GET = async (
  request: NextRequest,
  { params }: RouteContext<'/[locale]/session-expired'>,
): Promise<NextResponse> => {
  const { locale } = await params;
  await clearSession();
  const target = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  return NextResponse.redirect(new URL(`/${target}/sign-in?expired=1`, request.url));
};
