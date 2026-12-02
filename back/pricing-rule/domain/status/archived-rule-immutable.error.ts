import { DomainError } from '../../../shared/domain/domain-error.ts';

export class ArchivedRuleImmutableError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'archived_rule_immutable';

  constructor(id: number) {
    super(`The pricing rule ${id} is archived and can no longer be changed.`);
  }
}
