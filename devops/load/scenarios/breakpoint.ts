import { userJourney } from '../flows/user-journey.ts';
import type { Session } from '../lib/lifecycle.ts';
import { sessionToken } from '../lib/session/session-token.ts';
import { stages } from '../lib/scaled.ts';
import { breakpointThresholds, SUMMARY_TREND_STATS } from '../lib/thresholds.ts';

export { setup, teardown } from '../lib/lifecycle.ts';

/**
 * Breakpoint: the arrival rate climbs steadily until a budget breaks, then the run aborts. The
 * last rate reached before the abort is the capacity of the stack within its budgets. It is
 * expected to end in failure (exit code 99), which is why it never runs in CI.
 */
export const options = {
  scenarios: {
    breakpoint: {
      executor: 'ramping-arrival-rate',
      startRate: 5,
      timeUnit: '1s',
      preAllocatedVUs: 20,
      maxVUs: 300,
      stages: stages([[600, 400]]),
    },
  },
  thresholds: breakpointThresholds(),
  summaryTrendStats: SUMMARY_TREND_STATS,
};

export default (session: Session): void => {
  userJourney(sessionToken(session));
};
