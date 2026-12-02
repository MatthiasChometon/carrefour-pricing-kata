import { check, fail } from 'k6';

import { post } from './api-client.ts';
import { MANAGER_EMAIL, MANAGER_PASSWORD } from './settings.ts';

/**
 * Signs the demo pricing manager in once, in setup(): every virtual user then shares the token, as
 * one session would. Signing in on each iteration would measure scrypt and hit the login
 * throttlers (ADR 0011), which are never lifted, not even for load runs.
 */
export const signIn = (): string => {
  const response = post(
    '/auth/token',
    { email: MANAGER_EMAIL, password: MANAGER_PASSWORD },
    { name: 'sign_in', kind: 'write' },
  );
  const token: unknown = response.status === 200 ? response.json('accessToken') : undefined;
  if (!check(response, { 'sign-in answers 200': () => typeof token === 'string' })) {
    fail(`sign-in failed with status ${response.status}: is the stack seeded?`);
  }
  return token as string;
};
