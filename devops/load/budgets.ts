/**
 * Latency budgets of the API, per endpoint, derived from UX research and never from what the code
 * happens to measure today. A slower endpoint is a bug that fails the run; loosening a budget is a
 * product decision, not a test fix. The reasoning is detailed in docs/performance.md.
 *
 * The UX limits behind them:
 * - 100 ms: an answer feels instantaneous (Nielsen, "0.1 s").
 * - 400 ms: the Doherty threshold, beyond which people stop feeling in a conversation with the
 *   system; it bounds a whole mutation, from the click to the updated screen.
 * - 1 s: the user's flow of thought stays uninterrupted (Nielsen, "1 s"); the main content after a
 *   navigation must be there by then, server rendering and network included.
 */
export const UX_LIMITS_MS = { instant: 100, doherty: 400, flow: 1_000 } as const;

export type EndpointName =
  | 'health'
  | 'sign_in'
  | 'rules_list'
  | 'rule_get'
  | 'quote'
  | 'quote_large'
  | 'report_effectiveness'
  | 'report_top'
  | 'report_daily'
  | 'report_uplift'
  | 'rule_create'
  | 'rule_update'
  | 'rule_delete';

export type Budget = {
  /** 95th percentile, in milliseconds. */
  readonly p95: number;
  /** 99th percentile, in milliseconds: the slow tail must still fit the 1 s flow limit. */
  readonly p99: number;
};

/**
 * Reads take at most 300 ms at p95: the page that shows them is server-rendered by the BFF, which
 * needs the rest of the 1 s navigation budget for its own render and the network.
 */
export const READ_BUDGET: Budget = { p95: 300, p99: UX_LIMITS_MS.flow };

/**
 * Writes take at most 400 ms at p95: the Doherty threshold for the whole mutation; the optimistic
 * UI covers the gap until the server confirms.
 */
export const WRITE_BUDGET: Budget = { p95: UX_LIMITS_MS.doherty, p99: UX_LIMITS_MS.flow };

export const BUDGETS: Readonly<Record<EndpointName, Budget>> = {
  /** Probed every few seconds by the orchestrator: must answer instantly. */
  health: { p95: UX_LIMITS_MS.instant, p99: 200 },
  /**
   * scrypt makes the password check slow on purpose (brute-force cost); a sign-in is a one-off
   * step that only has to fit the 1 s flow limit.
   */
  sign_in: { p95: UX_LIMITS_MS.flow, p99: UX_LIMITS_MS.flow },
  rules_list: READ_BUDGET,
  rule_get: READ_BUDGET,
  /** The basket simulator re-prices as the user edits it: a read. */
  quote: READ_BUDGET,
  /** The 50-line basket of docs/architecture.md, section 10: same read budget. */
  quote_large: READ_BUDGET,
  report_effectiveness: READ_BUDGET,
  report_top: READ_BUDGET,
  report_daily: READ_BUDGET,
  report_uplift: READ_BUDGET,
  rule_create: WRITE_BUDGET,
  rule_update: WRITE_BUDGET,
  rule_delete: WRITE_BUDGET,
};

/** At most 1 % failed requests under the expected load; the smoke test allows none. */
export const ERROR_RATE_BUDGET = 0.01;

/**
 * Beyond the expected load (spike, stress), service may degrade but must stay usable: p95 within
 * the 1 s flow limit and at most 5 % errors.
 */
export const DEGRADED_BUDGET = { p95: UX_LIMITS_MS.flow, errorRate: 0.05 } as const;
