import 'server-only';
import { callApiAsUser } from '@/shared/api/authenticated-client';
import type { ApiResult } from '@/shared/api/api-result';
import type { RuleHistoryPage } from './pricing-rule.type';

/** Entries per page of a rule's history. */
export const RULE_HISTORY_PAGE_SIZE = 10;

/** One page of who created and changed a rule, newest first. */
export const loadRuleHistory = (id: number, page: number): Promise<ApiResult<RuleHistoryPage>> =>
  callApiAsUser((api) =>
    api.GET('/pricing-rules/{id}/history', {
      params: { path: { id }, query: { page, pageSize: RULE_HISTORY_PAGE_SIZE } },
    }),
  );
