import 'server-only';
import { callApiAsUser } from '@/shared/api/authenticated-client';
import type { ApiResult } from '@/shared/api/api-result';
import type { ReportDashboard, RuleFocus } from './report-dashboard.type';
import { REPORT_PAGE_SIZE, type ReportParams } from './filters/report-params';
import { periodDays, periodInstants } from './filters/report-period';
import type { EffectivenessPage, RuleDailyStats, RuleUplift, TopRules } from './report.type';

/** Rules in each of the top and flop lists. */
export const TOP_LIMIT = 5;

const loadEffectiveness = (params: ReportParams): Promise<ApiResult<EffectivenessPage>> =>
  callApiAsUser((api) =>
    api.GET('/reports/rules/effectiveness', {
      params: {
        query: {
          ...periodInstants(params.from, params.to),
          ...(params.segment === undefined ? {} : { segmentCode: params.segment }),
          ...(params.kind === undefined ? {} : { kind: params.kind }),
          sort: params.sort,
          order: params.order,
          page: params.page,
          pageSize: REPORT_PAGE_SIZE,
        },
      },
    }),
  );

const loadTopRules = (params: ReportParams): Promise<ApiResult<TopRules>> =>
  callApiAsUser((api) =>
    api.GET('/reports/rules/top', {
      params: {
        query: {
          ...periodInstants(params.from, params.to),
          metric: params.metric,
          limit: TOP_LIMIT,
        },
      },
    }),
  );

const loadDaily = (id: number, params: ReportParams): Promise<ApiResult<RuleDailyStats>> =>
  callApiAsUser((api) =>
    api.GET('/reports/rules/{id}/daily', {
      params: { path: { id }, query: periodDays(params.from, params.to) },
    }),
  );

const loadUplift = (id: number, params: ReportParams): Promise<ApiResult<RuleUplift>> =>
  callApiAsUser((api) =>
    api.GET('/reports/rules/{id}/uplift', {
      params: { path: { id }, query: periodInstants(params.from, params.to) },
    }),
  );

const rulesOf = (
  effectiveness: ApiResult<EffectivenessPage>,
  top: ApiResult<TopRules>,
): { ruleId: number; name: string }[] => [
  ...(top.ok ? top.data.top : []),
  ...(effectiveness.ok ? effectiveness.data.items : []),
];

/** The rule the URL names, else the best one of the period, else none. */
const focusedRule = (
  params: ReportParams,
  rules: { ruleId: number; name: string }[],
): { ruleId: number; name: string | undefined } | undefined => {
  if (params.rule !== undefined) {
    return { ruleId: params.rule, name: rules.find((rule) => rule.ruleId === params.rule)?.name };
  }
  return rules[0];
};

const loadFocus = async (
  focus: { ruleId: number; name: string | undefined },
  params: ReportParams,
): Promise<RuleFocus> => {
  const [daily, uplift] = await Promise.all([
    loadDaily(focus.ruleId, params),
    loadUplift(focus.ruleId, params),
  ]);
  return { ...focus, daily, uplift };
};

/** The table and top/flop first, then the trend and uplift of the rule in focus. */
export const loadReportDashboard = async (params: ReportParams): Promise<ReportDashboard> => {
  const [effectiveness, top] = await Promise.all([loadEffectiveness(params), loadTopRules(params)]);
  const focus = focusedRule(params, rulesOf(effectiveness, top));
  return {
    effectiveness,
    top,
    focus: focus === undefined ? undefined : await loadFocus(focus, params),
  };
};
