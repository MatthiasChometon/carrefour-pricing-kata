import { describe, expect, it } from 'vitest';
import { CAPTCHA_FIELD, readSignInForm } from './sign-in.schema';

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.set(name, value);
  });
  return data;
};

describe('readSignInForm', () => {
  it('reads the credentials, the Turnstile token and the target page', () => {
    const result = readSignInForm(
      form({
        email: ' manager@oneprice.example ',
        password: 'secret',
        [CAPTCHA_FIELD]: 'token',
        next: '/fr',
      }),
    );

    expect(result.data).toEqual({
      email: 'manager@oneprice.example',
      password: 'secret',
      captchaToken: 'token',
      next: '/fr',
    });
  });

  it('defaults a missing token and target to empty', () => {
    const result = readSignInForm(form({ email: 'a@b.c', password: 'x' }));

    expect(result.data).toMatchObject({ captchaToken: '', next: '' });
  });

  it.each([
    ['an empty e-mail', { email: '', password: 'x' }],
    ['a missing password', { email: 'a@b.c' }],
    ['a password over 128 characters', { email: 'a@b.c', password: 'x'.repeat(129) }],
  ])('rejects %s', (_label, fields) => {
    expect(readSignInForm(form(fields)).success).toBe(false);
  });
});
