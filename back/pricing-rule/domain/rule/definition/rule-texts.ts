import { InvalidPricingRuleError } from '../violations/invalid-pricing-rule.error.ts';

export const MAX_NAME_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 1000;

/** Trimmed; counted in characters (code points), as PostgreSQL's char_length does. */
export const normaliseName = (name: string): string => {
  const trimmed = name.trim();
  if (trimmed === '') {
    throw new InvalidPricingRuleError('name_blank');
  }
  if (characterCount(trimmed) > MAX_NAME_LENGTH) {
    throw new InvalidPricingRuleError('name_too_long');
  }
  return trimmed;
};

/** Trimmed; a blank description is no description. */
export const normaliseDescription = (description: string | undefined): string | undefined => {
  const trimmed = description?.trim();
  if (trimmed === undefined || trimmed === '') {
    return undefined;
  }
  if (characterCount(trimmed) > MAX_DESCRIPTION_LENGTH) {
    throw new InvalidPricingRuleError('description_too_long');
  }
  return trimmed;
};

const characterCount = (text: string): number => Array.from(text).length;
