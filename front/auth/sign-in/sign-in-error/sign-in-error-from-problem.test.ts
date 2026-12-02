import { describe, expect, it } from 'vitest';
import type { Problem } from '@/shared/api/problem';
import { signInErrorFromProblem } from './sign-in-error-from-problem';

const problem = (status: number, code?: string): Problem => ({
  status,
  title: 'Title',
  detail: 'Detail',
  ...(code === undefined ? {} : { code }),
});

describe('signInErrorFromProblem', () => {
  it.each([
    [401, undefined, 'invalidCredentials'],
    [429, undefined, 'tooManyAttempts'],
    [400, 'validation_failed', 'invalidInput'],
    [400, 'captcha_failed', 'captchaRequired'],
    [400, 'captcha_unavailable', 'captchaRequired'],
    [400, 'not_a_captcha_code', 'invalidInput'],
    [503, 'api_unreachable', 'unavailable'],
    [500, undefined, 'unavailable'],
  ])('reads a %i (%s) as %s', (status, code, expected) => {
    expect(signInErrorFromProblem(problem(status, code))).toBe(expected);
  });
});
