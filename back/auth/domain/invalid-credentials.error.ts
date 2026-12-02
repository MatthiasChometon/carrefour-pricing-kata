import { DomainError } from '../../shared/domain/domain-error.ts';

/** Same error, same message for an unknown email and a wrong password: no account enumeration. */
export class InvalidCredentialsError extends DomainError {
  readonly kind = 'unauthenticated';
  readonly code = 'invalid_credentials';

  constructor() {
    super('Invalid email or password.');
  }
}
