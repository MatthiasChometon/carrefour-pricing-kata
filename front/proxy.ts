import createMiddleware from 'next-intl/middleware';
import { routing } from '@/i18n/routing';

export default createMiddleware(routing);

export const config = {
  // Pages only: no Next.js internals, no file with an extension.
  matcher: '/((?!_next|_vercel|.*\\..*).*)',
};
