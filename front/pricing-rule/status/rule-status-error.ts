import { BFF_PROBLEM_CODES, type Problem } from '@/shared/api/problem';

/** Why an activation, archive or deletion was refused (RuleActions.errors). */
export type RuleStatusError =
  | 'forbidden'
  | 'conflict'
  | 'expired'
  | 'notDeletable'
  | 'invalidTransition'
  | 'notFound'
  | 'unavailable'
  | 'failed';

export type RuleStatusOutcome = { ok: true } | { ok: false; error: RuleStatusError };

const BY_CODE: Record<string, RuleStatusError> = {
  stale_version: 'conflict',
  pricing_rule_expired: 'expired',
  pricing_rule_not_deletable: 'notDeletable',
  invalid_status_transition: 'invalidTransition',
  archived_rule_immutable: 'invalidTransition',
  pricing_rule_not_found: 'notFound',
  [BFF_PROBLEM_CODES.unreachable]: 'unavailable',
  [BFF_PROBLEM_CODES.unexpectedBody]: 'unavailable',
};

/** The API's refusal of a status change, as one translated message. */
export const ruleStatusError = (problem: Problem): RuleStatusError => {
  const known = problem.code === undefined ? undefined : BY_CODE[problem.code];
  if (known !== undefined) {
    return known;
  }
  if (problem.status === 403) {
    return 'forbidden';
  }
  if (problem.status === 404) {
    return 'notFound';
  }
  return problem.status >= 500 ? 'unavailable' : 'failed';
};
