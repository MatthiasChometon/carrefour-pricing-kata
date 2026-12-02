import { describe, expect, it } from 'vitest';
import { toTokenRequest } from './token-request';

const input = { email: 'a@b.c', password: 'secret', captchaToken: 'turnstile', next: '/en' };

describe('toTokenRequest', () => {
  it('sends the Turnstile token when the API checks it', () => {
    expect(toTokenRequest(input, true)).toEqual({
      email: 'a@b.c',
      password: 'secret',
      captchaToken: 'turnstile',
    });
  });

  it('leaves the token out while the API would reject the unknown field', () => {
    expect(toTokenRequest(input, false)).toEqual({ email: 'a@b.c', password: 'secret' });
  });
});
