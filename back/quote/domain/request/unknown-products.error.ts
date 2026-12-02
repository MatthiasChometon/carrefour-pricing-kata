import type { DomainErrorExtensions } from '../../../shared/domain/domain-error-extensions.type.ts';
import { DomainError } from '../../../shared/domain/domain-error.ts';

export class UnknownProductsError extends DomainError {
  readonly kind = 'unprocessable';
  readonly code = 'unknown_products';

  constructor(readonly productIds: readonly number[]) {
    super(`No product has the id ${productIds.join(', ')}.`);
  }

  /** Every unknown id, so a client can flag the lines without parsing the detail. */
  override get extensions(): DomainErrorExtensions {
    return { productIds: this.productIds };
  }
}
