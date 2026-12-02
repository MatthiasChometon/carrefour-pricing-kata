'use server';

import { hasLocale } from 'next-intl';
import { redirect } from 'next/navigation';
import { routing } from '@/shared/i18n/routing';
import { clearSession } from '@/shared/session/session';

/**
 * Forgets the token on this browser; the API's tokens are short-lived and expire on their own.
 * The locale is bound by the page that renders the button, then re-checked here.
 */
export const signOut = async (locale: string): Promise<never> => {
  await clearSession();
  redirect(`/${hasLocale(routing.locales, locale) ? locale : routing.defaultLocale}/sign-in`);
};
