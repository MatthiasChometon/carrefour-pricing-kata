'use server';

import { callApiAsUser } from '@/auth/authenticated-api';
import type { ApiResult } from '@/shared/api/api-result';
import { isRuleWriter } from '../is-rule-writer';
import { ruleStatusError, type RuleStatusOutcome } from './rule-status-error';

const outcomeOf = <T>(result: ApiResult<T>): RuleStatusOutcome =>
  result.ok ? { ok: true } : { ok: false, error: ruleStatusError(result.problem) };

const FORBIDDEN: RuleStatusOutcome = { ok: false, error: 'forbidden' };

/** Draft → active, at the version the person saw. */
export const activateRule = async (id: number, version: number): Promise<RuleStatusOutcome> => {
  if (!(await isRuleWriter())) {
    return FORBIDDEN;
  }
  return outcomeOf(
    await callApiAsUser((api) =>
      api.POST('/pricing-rules/{id}/activate', { params: { path: { id } }, body: { version } }),
    ),
  );
};

/** Draft or active → archived, at the version the person saw. */
export const archiveRule = async (id: number, version: number): Promise<RuleStatusOutcome> => {
  if (!(await isRuleWriter())) {
    return FORBIDDEN;
  }
  return outcomeOf(
    await callApiAsUser((api) =>
      api.POST('/pricing-rules/{id}/archive', { params: { path: { id } }, body: { version } }),
    ),
  );
};

/** Removes a draft no sale used (ADR 0012); anything else is archived instead. */
export const deleteRule = async (id: number): Promise<RuleStatusOutcome> => {
  if (!(await isRuleWriter())) {
    return FORBIDDEN;
  }
  return outcomeOf(
    await callApiAsUser((api) => api.DELETE('/pricing-rules/{id}', { params: { path: { id } } })),
  );
};
