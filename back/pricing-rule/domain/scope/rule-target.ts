import { InvalidPricingRuleError } from '../rule/violations/invalid-pricing-rule.error.ts';
import type { RuleTargetInput, RuleTargetValue } from './rule-target-value.type.ts';

/** Value object: the one product or the one category a rule applies to. */
export class RuleTarget {
  private constructor(private readonly value: RuleTargetValue) {}

  /** Exactly one of the two ids, or `single_target`. */
  static of({ productId, categoryId }: RuleTargetInput): RuleTarget {
    if (productId !== undefined && categoryId === undefined) {
      return new RuleTarget({ type: 'product', productId });
    }
    if (categoryId !== undefined && productId === undefined) {
      return new RuleTarget({ type: 'category', categoryId });
    }
    throw new InvalidPricingRuleError('single_target');
  }

  /**
   * Client data not checked yet, built only to be compared with a stored target: anything but
   * exactly one id becomes a target equal to no other (`NaN` never equals an id).
   */
  static unchecked({ productId, categoryId }: RuleTargetInput): RuleTarget {
    if (productId !== undefined && categoryId === undefined) {
      return new RuleTarget({ type: 'product', productId });
    }
    if (categoryId !== undefined && productId === undefined) {
      return new RuleTarget({ type: 'category', categoryId });
    }
    return new RuleTarget({ type: 'category', categoryId: Number.NaN });
  }

  /** From storage, trusted: the table constraint holds the same rule. */
  static restore(value: RuleTargetValue): RuleTarget {
    return new RuleTarget({ ...value });
  }

  toValue(): RuleTargetValue {
    return { ...this.value };
  }

  /** Both ids, the one not targeted left undefined: the shape a client sends. */
  toInput(): RuleTargetInput {
    return this.value.type === 'product'
      ? { productId: this.value.productId, categoryId: undefined }
      : { productId: undefined, categoryId: this.value.categoryId };
  }

  equals(other: RuleTarget): boolean {
    const mine = this.toInput();
    const theirs = other.toInput();
    return mine.productId === theirs.productId && mine.categoryId === theirs.categoryId;
  }
}
