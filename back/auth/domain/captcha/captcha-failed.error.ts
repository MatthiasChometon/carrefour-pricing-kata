import { DomainError } from '../../../shared/domain/domain-error.ts';

/** The captcha token was refused: the visitor solves the challenge again. */
export class CaptchaFailedError extends DomainError {
  readonly kind = 'unprocessable';
  readonly code = 'captcha_failed';

  constructor() {
    super('The captcha could not be verified. Solve it again, then retry.');
  }
}
