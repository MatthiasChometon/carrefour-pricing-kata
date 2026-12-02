'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { readClientIp } from '@/shared/api/client-ip';
import { createApiClient } from '@/shared/api/client';
import { toApiResult } from '@/shared/api/to-api-result';
import { serverEnv } from '@/shared/env/server-env';
import { safeNextPath } from '../safe-next-path';
import { saveSession } from '../session';
import { signInErrorFromProblem } from './sign-in-error-from-problem';
import { readSignInForm } from './sign-in.schema';
import type { SignInState } from './sign-in-state';
import { toTokenRequest } from './token-request';

const emailOf = (form: FormData): string => {
  const email = form.get('email');
  return typeof email === 'string' ? email : '';
};

/**
 * Exchanges the credentials for an API token, server side: the token goes straight into an
 * httpOnly cookie and the browser only ever sees a redirect or a translated error.
 */
export const signIn = async (_previous: SignInState, form: FormData): Promise<SignInState> => {
  const parsed = readSignInForm(form);
  if (!parsed.success) {
    return { status: 'error', error: 'invalidInput', email: emailOf(form) };
  }
  const input = parsed.data;
  if (serverEnv().CAPTCHA_ENABLED && input.captchaToken === '') {
    return { status: 'error', error: 'captchaRequired', email: input.email };
  }

  const clientIp = readClientIp(await headers());
  const api = createApiClient(clientIp === undefined ? {} : { clientIp });
  const result = await toApiResult(() =>
    api.POST('/auth/token', { body: toTokenRequest(input, serverEnv().CAPTCHA_ENABLED) }),
  );
  if (!result.ok) {
    return { status: 'error', error: signInErrorFromProblem(result.problem), email: input.email };
  }

  await saveSession({
    accessToken: result.data.accessToken,
    expiresInSeconds: result.data.expiresIn,
    email: input.email,
  });
  redirect(safeNextPath(input.next, '/'));
};
