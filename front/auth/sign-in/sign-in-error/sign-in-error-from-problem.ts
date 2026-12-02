import type { Problem } from '@/shared/api/problem';
import { problemCodeOf, type ProblemCode } from '@/shared/api/problem-code';
import type { SignInError } from '../sign-in-state';

const CAPTCHA_CODES: ReadonlySet<ProblemCode | undefined> = new Set<ProblemCode>([
  'captcha_failed',
  'captcha_unavailable',
]);

/**
 * Turns the API's refusal of POST /auth/token into what the person can act on. A 401 never says
 * whether the e-mail exists; anything unexpected reads as "unavailable", never as a raw message.
 */
export const signInErrorFromProblem = (problem: Problem): SignInError => {
  switch (problem.status) {
    case 401:
      return 'invalidCredentials';
    case 429:
      return 'tooManyAttempts';
    case 400:
      return CAPTCHA_CODES.has(problemCodeOf(problem)) ? 'captchaRequired' : 'invalidInput';
    default:
      return 'unavailable';
  }
};
