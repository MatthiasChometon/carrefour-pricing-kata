import { InvalidPricingRuleError } from '../violations/invalid-pricing-rule.error.ts';
import { characterCount } from './character-count.ts';

export const MAX_NAME_LENGTH = 120;

/** Value object: the name of a rule, trimmed, never blank, at most 120 characters. */
export class RuleName {
  private constructor(readonly value: string) {}

  static of(text: string): RuleName {
    const trimmed = text.trim();
    if (trimmed === '') {
      throw new InvalidPricingRuleError('name_blank');
    }
    if (characterCount(trimmed) > MAX_NAME_LENGTH) {
      throw new InvalidPricingRuleError('name_too_long');
    }
    return new RuleName(trimmed);
  }

  /** From storage, trusted: the table constraints hold the same rules. */
  static restore(text: string): RuleName {
    return new RuleName(text);
  }

  equals(other: RuleName): boolean {
    return other.value === this.value;
  }
}
