import 'server-only';
import { callApiAsUser } from '@/shared/api/authenticated-client';
import type { ApiResult } from '@/shared/api/api-result';
import { RULE_PAGE_SIZE, type RuleListParams } from '../list/rule-list-params';
import type { PricingRuleDetail, PricingRulePage } from './pricing-rule.type';

/** One page of rules, filtered and sorted as the URL says. */
export const loadRulePage = (params: RuleListParams): Promise<ApiResult<PricingRulePage>> =>
  callApiAsUser((api) =>
    api.GET('/pricing-rules', {
      params: {
        query: {
          ...(params.status === undefined ? {} : { status: params.status }),
          ...(params.kind === undefined ? {} : { kind: params.kind }),
          ...(params.segment === undefined ? {} : { segmentCode: params.segment }),
          sort: params.sort,
          order: params.order,
          page: params.page,
          pageSize: RULE_PAGE_SIZE,
        },
      },
    }),
  );

/** One rule with its shadowing, as its page shows it. */
export const loadRule = (id: number): Promise<ApiResult<PricingRuleDetail>> =>
  callApiAsUser((api) => api.GET('/pricing-rules/{id}', { params: { path: { id } } }));
