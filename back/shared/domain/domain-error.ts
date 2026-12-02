import type { DomainErrorKind } from './domain-error-kind.type.ts';

/**
 * Base class of every business error. The domain only says what went wrong (`kind`, `code`,
 * message); the HTTP layer decides how it is rendered.
 */
export abstract class DomainError extends Error {
  abstract readonly kind: DomainErrorKind;
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
