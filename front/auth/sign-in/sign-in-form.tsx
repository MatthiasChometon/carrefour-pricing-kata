'use client';

import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { useLocale, useTranslations } from 'next-intl';
import { useActionState, useEffect, useRef } from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { CAPTCHA_FIELD } from './sign-in.schema';
import { SignInErrorMessage } from './sign-in-error-message';
import { INITIAL_SIGN_IN_STATE, type SignInState } from './sign-in-state';

export type SignInFormProps = {
  action: (previous: SignInState, form: FormData) => Promise<SignInState>;
  nextPath: string;
  captchaSiteKey: string;
  nonce?: string;
};

/** E-mail, password and Turnstile; the Server Action answers with an error or a redirect. */
export const SignInForm = ({
  action,
  nextPath,
  captchaSiteKey,
  nonce,
}: SignInFormProps): React.JSX.Element => {
  const t = useTranslations('SignIn');
  const locale = useLocale();
  const [state, submit, pending] = useActionState(action, INITIAL_SIGN_IN_STATE);
  const captcha = useRef<TurnstileInstance>(null);

  // A Turnstile token is single-use: every refused attempt needs a fresh one.
  useEffect(() => {
    if (state.status === 'error') {
      captcha.current?.reset();
    }
  }, [state]);

  const failed = state.status === 'error';
  return (
    <form action={submit} className="grid gap-4">
      <input type="hidden" name="next" value={nextPath} />
      <div className="grid gap-2">
        <Label htmlFor="email">{t('email')}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          maxLength={254}
          defaultValue={failed ? state.email : ''}
          aria-invalid={failed}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">{t('password')}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          aria-invalid={failed}
        />
      </div>
      <div aria-label={t('captcha')} role="group">
        <Turnstile
          ref={captcha}
          siteKey={captchaSiteKey}
          options={{ language: locale, theme: 'auto', responseFieldName: CAPTCHA_FIELD }}
          {...(nonce === undefined ? {} : { scriptOptions: { nonce } })}
        />
      </div>
      {failed && <SignInErrorMessage error={state.error} />}
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {pending ? t('submitting') : t('submit')}
      </Button>
    </form>
  );
};
