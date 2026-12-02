import { routing } from '@/shared/i18n/routing';

/** Pages reachable without a session, after the locale prefix. */
const PUBLIC_PAGES = ['/sign-in', '/session-expired'];

export type AccessDecision = { kind: 'continue' } | { kind: 'redirect'; to: string };

const splitLocale = (pathname: string): { locale: string; page: string } | undefined => {
  const [, first = '', ...rest] = pathname.split('/');
  const locale = routing.locales.find((candidate) => candidate === first);
  return locale === undefined ? undefined : { locale, page: `/${rest.join('/')}` };
};

const isPublic = (page: string): boolean =>
  PUBLIC_PAGES.some((publicPage) => page === publicPage || page.startsWith(`${publicPage}/`));

/**
 * Who may see a page, decided before rendering: without a session every page but sign-in sends
 * to sign-in (remembering where to come back); with one, sign-in sends home. A path without a
 * locale goes on to next-intl, which redirects it to a prefixed one, checked on the next request.
 */
export const decideAccess = ({
  pathname,
  search,
  hasSession,
}: {
  pathname: string;
  search: string;
  hasSession: boolean;
}): AccessDecision => {
  const route = splitLocale(pathname);
  if (route === undefined) {
    return { kind: 'continue' };
  }
  if (route.page === '/sign-in' && hasSession) {
    return { kind: 'redirect', to: `/${route.locale}` };
  }
  if (isPublic(route.page) || hasSession) {
    return { kind: 'continue' };
  }
  const next = encodeURIComponent(`${pathname}${search}`);
  return { kind: 'redirect', to: `/${route.locale}/sign-in?next=${next}` };
};
