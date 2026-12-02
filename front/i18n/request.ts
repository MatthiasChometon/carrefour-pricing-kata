import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { redirect } from 'next/navigation';
import * as rootParams from 'next/root-params';
import { messages } from './messages';
import { routing } from './routing';

export default getRequestConfig(async ({ locale }) => {
  const requested = locale ?? (await rootParams.locale());
  if (!hasLocale(routing.locales, requested)) {
    // Not `notFound()`: it would fall to Next.js's prerendered root 404, which proxy.ts never sees
    // and whose scripts carry no CSP nonce. The localised 404 is rendered per request instead.
    redirect(`/${routing.defaultLocale}/not-found`);
  }
  return { locale: requested, messages: messages[requested], timeZone: 'Europe/Paris' };
});
