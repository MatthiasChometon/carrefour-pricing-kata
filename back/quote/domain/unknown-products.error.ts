import { DomainError } from '../../shared/domain/domain-error.ts';

export class UnknownProductsError extends DomainError {
  readonly kind = 'unprocessable';
  readonly code = 'unknown_products';

  constructor(readonly productIds: readonly number[]) {
    super(`No product has the id ${productIds.join(', ')}.`);
  }
}
