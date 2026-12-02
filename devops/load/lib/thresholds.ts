import {
  BUDGETS,
  DEGRADED_BUDGET,
  ERROR_RATE_BUDGET,
  READ_BUDGET,
  WRITE_BUDGET,
  type EndpointName,
} from '../budgets.ts';

type Threshold = string | { threshold: string; abortOnFail: boolean; delayAbortEval?: string };

export type Thresholds = Record<string, Threshold[]>;

const ENDPOINTS = Object.keys(BUDGETS) as EndpointName[];

const durationOf = (name: EndpointName): string => `http_req_duration{name:${name}}`;

/**
 * The budgets of budgets.ts as k6 thresholds, one per endpoint so that a slow route cannot hide
 * behind fast ones. Any crossed threshold makes k6 exit with code 99, which fails the job.
 */
export const budgetThresholds = (errorRate: number = ERROR_RATE_BUDGET): Thresholds => ({
  http_req_failed: [`rate<=${errorRate}`],
  checks: [`rate>=${1 - errorRate}`],
  ...Object.fromEntries(
    ENDPOINTS.map((name) => [
      durationOf(name),
      [`p(95)<${BUDGETS[name].p95}`, `p(99)<${BUDGETS[name].p99}`],
    ]),
  ),
});

/**
 * Smoke: the budgets with no failed request, and every endpoint must have been called at least
 * once (`count>0`): a flow that silently skips a call would otherwise pass with an empty series.
 */
export const smokeThresholds = (): Thresholds =>
  Object.fromEntries(
    Object.entries(budgetThresholds(0)).map(([metric, thresholds]) => [
      metric,
      metric.startsWith('http_req_duration') ? [...thresholds, 'count>0'] : thresholds,
    ]),
  );

/** Spike and stress: degraded but usable, for every endpoint. */
export const degradedThresholds = (): Thresholds => ({
  http_req_failed: [`rate<=${DEGRADED_BUDGET.errorRate}`],
  checks: [`rate>=${1 - DEGRADED_BUDGET.errorRate}`],
  ...Object.fromEntries(
    ENDPOINTS.map((name) => [durationOf(name), [`p(95)<${DEGRADED_BUDGET.p95}`]]),
  ),
});

/**
 * Breakpoint: the normal budgets on the whole traffic, aborting the run as soon as one breaks (after
 * a short warm-up), so the summary tells the arrival rate the API held.
 */
export const breakpointThresholds = (): Thresholds => {
  const abort = (threshold: string): Threshold => ({
    threshold,
    abortOnFail: true,
    delayAbortEval: '20s',
  });
  return {
    http_req_failed: [abort(`rate<=${ERROR_RATE_BUDGET}`)],
    'http_req_duration{kind:read}': [abort(`p(95)<${READ_BUDGET.p95}`)],
    'http_req_duration{kind:write}': [abort(`p(95)<${WRITE_BUDGET.p95}`)],
    // Registered so that the per-endpoint percentiles appear in the summary; they never abort.
    ...Object.fromEntries(ENDPOINTS.map((name) => [durationOf(name), ['max>=0']])),
  };
};

/** Percentiles reported in the summary. */
export const SUMMARY_TREND_STATS = ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'];
