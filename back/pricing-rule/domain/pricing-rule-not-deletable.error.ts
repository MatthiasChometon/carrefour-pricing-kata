import { DomainError } from '../../shared/domain/domain-error.ts';

/** Deleting would erase history: only an unused draft goes away, everything else is archived. */
export class PricingRuleNotDeletableError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'pricing_rule_not_deletable';

  constructor(id: number) {
    super(
      `The pricing rule ${id} cannot be deleted: only a draft never applied to a sale can be. ` +
        'Archive it instead, which keeps the sales history and the audit trail intact.',
    );
  }
}
