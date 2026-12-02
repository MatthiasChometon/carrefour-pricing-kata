import type { Locator, Page } from '@playwright/test';
import type { DemoUser } from '../demo-users.ts';

/** The sign-in page in English, reached through accessible roles and names only. */
export type SignInPage = {
  heading: Locator;
  email: Locator;
  password: Locator;
  submit: Locator;
  error: Locator;
  expiredNotice: Locator;
  goto: (query?: string) => Promise<void>;
  signInAs: (credentials: Pick<DemoUser, 'email' | 'password'>) => Promise<void>;
};

export const signInPage = (page: Page): SignInPage => {
  const email = page.getByLabel('E-mail');
  const password = page.getByLabel('Password');
  const submit = page.getByRole('button', { name: 'Sign in' });
  return {
    heading: page.getByRole('heading', { name: 'Sign in' }),
    email,
    password,
    submit,
    // Next.js adds an empty route announcer with the same role.
    error: page.getByRole('alert').filter({ hasText: /\S/ }),
    expiredNotice: page.getByRole('status').filter({ hasText: 'Your session has ended' }),
    goto: async (query = '') => {
      await page.goto(`/en/sign-in${query}`);
    },
    signInAs: async (credentials) => {
      await email.fill(credentials.email);
      await password.fill(credentials.password);
      await submit.click();
    },
  };
};
