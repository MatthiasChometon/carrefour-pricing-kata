import type { DomainErrorExtensions } from './domain-error-extensions.type.ts';
import type { DomainErrorKind } from './domain-error-kind.type.ts';

/**
 * Base class of every business error. The domain only says what went wrong (`kind`, `code`,
 * message, and `extensions` when a client needs more than the message); the HTTP layer decides
 * how it is rendered.
 */
export abstract class DomainError extends Error {
  abstract readonly kind: DomainErrorKind;
  abstract readonly code: string;

  /** None by default; an error overrides it to expose, say, the ids that caused it. */
  get extensions(): DomainErrorExtensions {
    return {};
  }

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
