'use client';

import { useTranslations } from 'next-intl';
import type { SignInError } from '../sign-in-state';

/** The translated explanation of a failed attempt, announced to screen readers when it appears. */
export const SignInErrorMessage = ({
  id,
  error,
}: {
  id: string;
  error: SignInError;
}): React.JSX.Element => {
  const t = useTranslations('SignIn.errors');
  const messages: Record<SignInError, string> = {
    invalidCredentials: t('invalidCredentials'),
    tooManyAttempts: t('tooManyAttempts'),
    invalidInput: t('invalidInput'),
    captchaRequired: t('captchaRequired'),
    unavailable: t('unavailable'),
  };
  return (
    <p id={id} role="alert" className="text-destructive text-sm font-medium">
      {messages[error]}
    </p>
  );
};
