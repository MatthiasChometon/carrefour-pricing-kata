import { InvalidPricingRuleError } from '../violations/invalid-pricing-rule.error.ts';
import { characterCount } from './character-count.ts';

export const MAX_DESCRIPTION_LENGTH = 1000;

/**
 * Value object: the optional description of a rule, trimmed, at most 1000 characters. A blank
 * text is no description (`value` undefined).
 */
export class RuleDescription {
  private constructor(readonly value: string | undefined) {}

  static of(text: string | undefined): RuleDescription {
    const trimmed = text?.trim();
    if (trimmed === undefined || trimmed === '') {
      return new RuleDescription(undefined);
    }
    if (characterCount(trimmed) > MAX_DESCRIPTION_LENGTH) {
      throw new InvalidPricingRuleError('description_too_long');
    }
    return new RuleDescription(trimmed);
  }

  /** From storage, trusted: the table constraints hold the same rules. */
  static restore(text: string | undefined): RuleDescription {
    return new RuleDescription(text);
  }

  equals(other: RuleDescription): boolean {
    return other.value === this.value;
  }
}
