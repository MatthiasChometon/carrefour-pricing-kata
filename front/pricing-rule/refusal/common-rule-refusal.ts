import type { Problem } from '@/shared/api/problem';
import { byProblemCode, type ProblemCode } from '@/shared/api/problem-code';

/** The refusals a save and a status change share, each with its own message in each screen. */
export type CommonRuleRefusal = 'conflict' | 'notFound' | 'forbidden' | 'unavailable';

export const COMMON_RULE_REFUSAL_BY_CODE = {
  stale_version: 'conflict',
  pricing_rule_not_found: 'notFound',
  api_unreachable: 'unavailable',
  unexpected_api_response: 'unavailable',
} as const satisfies Partial<Record<ProblemCode, CommonRuleRefusal>>;

const byStatus = (status: number): CommonRuleRefusal | undefined => {
  if (status === 403) {
    return 'forbidden';
  }
  if (status === 404) {
    return 'notFound';
  }
  return status >= 500 ? 'unavailable' : undefined;
};

/**
 * A refusal of a rule write that is not specific to the action: a stale version, a rule gone, a
 * role refused, the API down. Undefined when the action has to explain the problem itself.
 */
export const commonRuleRefusal = (problem: Problem): CommonRuleRefusal | undefined =>
  byProblemCode<CommonRuleRefusal>(COMMON_RULE_REFUSAL_BY_CODE, problem) ??
  byStatus(problem.status);
