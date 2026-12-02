import { hasLocale } from 'next-intl';
import { routing, type Locale } from './routing';

/**
 * Request header the proxy fills with the locale of the requested path. Server Actions read it:
 * `next/root-params` is not available there, and they are posted to the page they belong to.
 */
export const PATH_LOCALE_HEADER = 'x-path-locale';

/** The locale prefix of a path (`/fr/rules` gives `fr`), if it is a supported one. */
export const pathLocale = (pathname: string): Locale | undefined => {
  const segment = pathname.split('/')[1];
  return hasLocale(routing.locales, segment) ? segment : undefined;
};
