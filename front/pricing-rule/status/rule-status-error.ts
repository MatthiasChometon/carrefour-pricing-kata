import type { Problem } from '@/shared/api/problem';
import { byProblemCode, type ProblemCode } from '@/shared/api/problem-code';
import { commonRuleRefusal } from '../refusal/common-rule-refusal';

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

/** The codes only a status change meets; the shared ones are in `commonRuleRefusal`. */
export const RULE_STATUS_ERROR_BY_CODE = {
  pricing_rule_expired: 'expired',
  pricing_rule_not_deletable: 'notDeletable',
  invalid_status_transition: 'invalidTransition',
  archived_rule_immutable: 'invalidTransition',
} as const satisfies Partial<Record<ProblemCode, RuleStatusError>>;

/** The API's refusal of a status change, as one translated message. */
export const ruleStatusError = (problem: Problem): RuleStatusError =>
  byProblemCode<RuleStatusError>(RULE_STATUS_ERROR_BY_CODE, problem) ??
  commonRuleRefusal(problem) ??
  'failed';
