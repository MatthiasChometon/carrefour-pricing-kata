import { DomainError } from '../../../shared/domain/domain-error.ts';

/** The captcha provider gave no answer: the login is refused (fail closed) until it is back. */
export class CaptchaUnavailableError extends DomainError {
  readonly kind = 'unavailable';
  readonly code = 'captcha_unavailable';

  constructor(readonly reason: string) {
    super('The captcha check is unavailable for the moment. Retry in a few minutes.');
  }
}
