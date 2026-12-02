import { describe, expect, it } from 'vitest';
import { isFieldError, type SignInError } from './sign-in-state';

describe('isFieldError', () => {
  it.each<[SignInError, boolean]>([
    ['invalidCredentials', true],
    ['invalidInput', true],
    ['captchaRequired', false],
    ['tooManyAttempts', false],
    ['unavailable', false],
  ])('%s → %s', (error, expected) => {
    expect(isFieldError(error)).toBe(expected);
  });
});
