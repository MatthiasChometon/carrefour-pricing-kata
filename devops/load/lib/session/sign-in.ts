import { check, fail } from 'k6';

import { post, type Response } from '../api-client.ts';
import { CAPTCHA_TOKEN, MANAGER_EMAIL, MANAGER_PASSWORD } from '../settings.ts';

const TOO_MANY_REQUESTS = 429;

const requestToken = (expectedStatuses?: readonly number[]): Response =>
  post(
    '/auth/token',
    { email: MANAGER_EMAIL, password: MANAGER_PASSWORD, captchaToken: CAPTCHA_TOKEN },
    {
      name: 'sign_in',
      kind: 'write',
      ...(expectedStatuses === undefined ? {} : { expectedStatuses }),
    },
  );

const tokenOf = (response: Response): string | undefined => {
  const token: unknown = response.status === 200 ? response.json('accessToken') : undefined;
  return typeof token === 'string' ? token : undefined;
};

/**
 * Signs the demo pricing manager in, in setup(): every virtual user then shares the token, as one
 * session would. Signing in on each iteration would measure scrypt and hit the login throttlers
 * (ADR 0011), which are never lifted, not even for load runs.
 */
export const signIn = (): string => {
  const response = requestToken();
  const token = tokenOf(response);
  if (!check(response, { 'sign-in answers 200': () => token !== undefined })) {
    fail(`sign-in failed with status ${response.status}: is the stack seeded?`);
  }
  return token as string;
};

/**
 * A later sign-in from one virtual user, for long runs (session-token.ts). The login throttlers may
 * answer 429 when several users renew at once: that is expected, not a failed request, and the
 * caller keeps its current token and tries again later.
 */
export const trySignIn = (): string | undefined => tokenOf(requestToken([200, TOO_MANY_REQUESTS]));
