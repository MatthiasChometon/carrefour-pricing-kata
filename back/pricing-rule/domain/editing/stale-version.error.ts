import { DomainError } from '../../../shared/domain/domain-error.ts';

/** Someone changed the rule after the client read it: reload, then apply the change again. */
export class StaleVersionError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'stale_version';

  constructor(id: number, expectedVersion: number) {
    super(
      `The pricing rule ${id} is no longer at version ${expectedVersion}: ` +
        'reload it and apply your change again.',
    );
  }
}
