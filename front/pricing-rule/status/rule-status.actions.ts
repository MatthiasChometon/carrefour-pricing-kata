'use server';

import { callApiAsUser } from '@/shared/api/authenticated-client';
import type { ApiResult } from '@/shared/api/api-result';
import { isPositiveId } from '@/shared/validation/positive-id';
import { isRuleWriter } from '../access/is-rule-writer';
import { ruleStatusError, type RuleStatusOutcome } from './rule-status-error';

const outcomeOf = <T>(result: ApiResult<T>): RuleStatusOutcome =>
  result.ok ? { ok: true } : { ok: false, error: ruleStatusError(result.problem) };

const FORBIDDEN: RuleStatusOutcome = { ok: false, error: 'forbidden' };

/** A Server Action is a public endpoint: its arguments are checked, whatever their types say. */
const INVALID_ID: RuleStatusOutcome = { ok: false, error: 'notFound' };
const INVALID_VERSION: RuleStatusOutcome = { ok: false, error: 'conflict' };

const idError = (id: unknown): RuleStatusOutcome | undefined =>
  isPositiveId(id) ? undefined : INVALID_ID;

const versionError = (version: unknown): RuleStatusOutcome | undefined =>
  isPositiveId(version) ? undefined : INVALID_VERSION;

/**
 * Every status change goes through the same gate: the role first, then the arguments (`version`
 * only when the change takes one), and only then the API call.
 */
const guarded = async <T>(
  args: { id: unknown; version?: unknown },
  call: () => Promise<ApiResult<T>>,
): Promise<RuleStatusOutcome> => {
  if (!(await isRuleWriter())) {
    return FORBIDDEN;
  }
  const invalid = idError(args.id) ?? ('version' in args ? versionError(args.version) : undefined);
  return invalid ?? outcomeOf(await call());
};

/** Draft → active, at the version the person saw. */
export const activateRule = async (id: number, version: number): Promise<RuleStatusOutcome> =>
  guarded({ id, version }, () =>
    callApiAsUser((api) =>
      api.POST('/pricing-rules/{id}/activate', { params: { path: { id } }, body: { version } }),
    ),
  );

/** Draft or active → archived, at the version the person saw. */
export const archiveRule = async (id: number, version: number): Promise<RuleStatusOutcome> =>
  guarded({ id, version }, () =>
    callApiAsUser((api) =>
      api.POST('/pricing-rules/{id}/archive', { params: { path: { id } }, body: { version } }),
    ),
  );

/** Removes a draft no sale used (ADR 0012); anything else is archived instead. */
export const deleteRule = async (id: number): Promise<RuleStatusOutcome> =>
  guarded({ id }, () =>
    callApiAsUser((api) => api.DELETE('/pricing-rules/{id}', { params: { path: { id } } })),
  );
