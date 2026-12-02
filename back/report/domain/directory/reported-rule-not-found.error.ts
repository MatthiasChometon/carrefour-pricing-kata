import { DomainError } from '../../../shared/domain/domain-error.ts';

export class ReportedRuleNotFoundError extends DomainError {
  readonly kind = 'not_found';
  readonly code = 'pricing_rule_not_found';

  constructor(id: number) {
    super(`No pricing rule has the id ${id}.`);
  }
}
