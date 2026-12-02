import type { Locale } from '@/shared/i18n/routing';
import { messages } from '@/shared/i18n/messages/messages';

/** The message at a dotted path (`Rules.form.formErrors.conflict`), or undefined if none. */
export const catalogueMessage = (locale: Locale, path: string): string | undefined => {
  const value = path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        typeof node === 'object' && node !== null
          ? (node as Record<string, unknown>)[key]
          : undefined,
      messages[locale],
    );
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
};

/** Every (locale, message path) pair, for `it.each` over the problems a screen translates. */
export const inBothLocales = (paths: readonly string[]): [Locale, string][] =>
  paths.flatMap((path): [Locale, string][] => [
    ['en', path],
    ['fr', path],
  ]);
