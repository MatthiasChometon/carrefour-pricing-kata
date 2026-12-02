import type { Locator, Page } from '@playwright/test';
import type { DemoUser } from '../demo-users.ts';

/** The words of the page in each locale, as the front's message catalogues write them. */
const WORDS = {
  en: { heading: 'Sign in', password: 'Password', submit: 'Sign in' },
  fr: { heading: 'Connexion', password: 'Mot de passe', submit: 'Se connecter' },
} as const;

/** The sign-in page (English unless told), reached through accessible roles and names only. */
export type SignInPage = {
  heading: Locator;
  email: Locator;
  password: Locator;
  submit: Locator;
  error: Locator;
  expiredNotice: Locator;
  /** Where the server sends the browser once signed in (a hidden field has no role to query). */
  keptNext: Locator;
  goto: (query?: string) => Promise<void>;
  signInAs: (credentials: Pick<DemoUser, 'email' | 'password'>) => Promise<void>;
};

export const signInPage = (page: Page, locale: keyof typeof WORDS = 'en'): SignInPage => {
  const words = WORDS[locale];
  const email = page.getByLabel('E-mail');
  const password = page.getByLabel(words.password);
  const submit = page.getByRole('button', { name: words.submit });
  return {
    heading: page.getByRole('heading', { name: words.heading }),
    email,
    password,
    submit,
    // Next.js adds an empty route announcer with the same role.
    error: page.getByRole('alert').filter({ hasText: /\S/ }),
    expiredNotice: page.getByRole('status').filter({ hasText: 'Your session has ended' }),
    keptNext: page.locator('input[type="hidden"][name="next"]'),
    goto: async (query = '') => {
      await page.goto(`/${locale}/sign-in${query}`);
    },
    signInAs: async (credentials) => {
      await email.fill(credentials.email);
      await password.fill(credentials.password);
      await submit.click();
    },
  };
};
