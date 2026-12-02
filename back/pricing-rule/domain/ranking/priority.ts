import { InvalidPricingRuleError } from '../rule/violations/invalid-pricing-rule.error.ts';

export const MIN_PRIORITY = 0;

export const MAX_PRIORITY = 1000;

/** Value object: the rank of a rule among the rules competing for a line (higher wins). */
export class Priority {
  private constructor(readonly value: number) {}

  static of(value: number): Priority {
    if (!Number.isInteger(value) || value < MIN_PRIORITY || value > MAX_PRIORITY) {
      throw new InvalidPricingRuleError('priority_out_of_range');
    }
    return new Priority(value);
  }

  /** From storage, trusted: the table constraint holds the same rule. */
  static restore(value: number): Priority {
    return new Priority(value);
  }

  equals(other: Priority): boolean {
    return other.value === this.value;
  }
}
