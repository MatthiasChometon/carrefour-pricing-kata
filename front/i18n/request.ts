import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import * as rootParams from 'next/root-params';
import { messages } from './messages/messages';
import { PATH_LOCALE_HEADER } from './path-locale';
import { routing } from './routing';

/**
 * The locale of the page being rendered. `next/root-params` throws inside a Server Action, which is
 * posted to its page's path: there, the locale the proxy read from that path is used instead.
 */
const requestLocale = async (): Promise<string | undefined> => {
  const requestHeaders = await headers();
  return requestHeaders.has('next-action')
    ? (requestHeaders.get(PATH_LOCALE_HEADER) ?? undefined)
    : rootParams.locale();
};

export default getRequestConfig(async ({ locale }) => {
  const requested = locale ?? (await requestLocale());
  if (!hasLocale(routing.locales, requested)) {
    // Not `notFound()`: it would fall to Next.js's prerendered root 404, which proxy.ts never sees
    // and whose scripts carry no CSP nonce. The localised 404 is rendered per request instead.
    redirect(`/${routing.defaultLocale}/not-found`);
  }
  return { locale: requested, messages: messages[requested], timeZone: 'Europe/Paris' };
});
