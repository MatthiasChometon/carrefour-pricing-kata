import { hasLocale } from 'next-intl';
import { NextResponse, type NextRequest } from 'next/server';
import { clearSession } from '@/auth/session';
import { routing } from '@/i18n/routing';

/**
 * Where a refused token ends up: Server Components cannot delete cookies, so they redirect here,
 * and this handler forgets the session before showing the sign-in page with a notice.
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
