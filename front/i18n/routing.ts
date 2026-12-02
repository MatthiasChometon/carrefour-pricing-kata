import { defineRouting } from 'next-intl/routing';

/** Every page lives under its locale prefix: `/en/...`, `/fr/...`. */
export const routing = defineRouting({
  locales: ['en', 'fr'],
  defaultLocale: 'en',
  localePrefix: 'always',
});

export type Locale = (typeof routing.locales)[number];
