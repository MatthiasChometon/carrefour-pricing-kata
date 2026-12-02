import type { Problem } from './problem';

/**
 * Every problem `code` the front knows. The OpenAPI document types `code` as a plain string, so
 * the list is kept here, copied from the API's DomainError codes; a mapping keyed by
 * `ProblemCode` cannot hold a misspelt code.
 */
export const PROBLEM_CODES = [
  // Sign-in
  'captcha_failed',
  'captcha_unavailable',
  'invalid_credentials',
  // Pricing rule lifecycle
  'stale_version',
  'pricing_rule_not_found',
  'pricing_rule_frozen',
  'pricing_rule_expired',
  'pricing_rule_not_deletable',
  'archived_rule_immutable',
  'invalid_status_transition',
  // Pricing rule violations (422), one per form field rule
  'name_blank',
  'name_too_long',
  'description_too_long',
  'percentage_out_of_range',
  'percentage_too_precise',
  'amount_not_positive',
  'quantity_below_one',
  'single_target',
  'period_reversed',
  'validity_end_past',
  'priority_out_of_range',
  'window_weekday_invalid',
  'window_time_invalid',
  'window_reversed',
  'windows_overlap',
  'unknown_product',
  'unknown_category',
  'unknown_segment',
  // Quote
  'unknown_products',
  // Made up by the BFF when the API cannot answer usefully
  'api_unreachable',
  'unexpected_api_response',
] as const;

export type ProblemCode = (typeof PROBLEM_CODES)[number];

const KNOWN: ReadonlySet<string> = new Set(PROBLEM_CODES);

const isProblemCode = (code: string): code is ProblemCode => KNOWN.has(code);

/** The problem's code when the front knows it; an unknown code reads as no code at all. */
export const problemCodeOf = (problem: Problem): ProblemCode | undefined =>
  problem.code !== undefined && isProblemCode(problem.code) ? problem.code : undefined;

/** Looks the problem's code up in a mapping keyed by known codes. */
export const byProblemCode = <T>(
  mapping: Readonly<Partial<Record<ProblemCode, T>>>,
  problem: Problem,
): T | undefined => {
  const code = problemCodeOf(problem);
  return code === undefined ? undefined : mapping[code];
};
