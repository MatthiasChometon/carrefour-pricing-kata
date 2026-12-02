import type { Locator, Page } from '@playwright/test';

const WORDS = {
  en: { heading: 'Welcome to OnePrice', signedInAs: 'Signed in as' },
  fr: { heading: 'Bienvenue sur OnePrice', signedInAs: 'Connecté en tant que' },
} as const;

/** The home page a signed-in user lands on (English unless told). */
export type HomePage = {
  heading: Locator;
  signedInAs: (email: string) => Locator;
};

export const homePage = (page: Page, locale: keyof typeof WORDS = 'en'): HomePage => ({
  heading: page.getByRole('heading', { name: WORDS[locale].heading }),
  signedInAs: (email) => page.getByText(`${WORDS[locale].signedInAs} ${email}`),
});
