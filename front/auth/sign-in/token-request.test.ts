import { describe, expect, it } from 'vitest';
import { toTokenRequest } from './token-request';

const input = { email: 'a@b.c', password: 'secret', captchaToken: 'turnstile', next: '/en' };

describe('toTokenRequest', () => {
  it('sends the credentials and the Turnstile token the API requires, not the next path', () => {
    expect(toTokenRequest(input)).toEqual({
      email: 'a@b.c',
      password: 'secret',
      captchaToken: 'turnstile',
    });
  });
});
