import { userJourney } from '../flows/user-journey.ts';
import type { Session } from '../lib/lifecycle.ts';
import { sessionToken } from '../lib/session/session-token.ts';
import { stages } from '../lib/scaled.ts';
import { degradedThresholds, SUMMARY_TREND_STATS } from '../lib/thresholds.ts';

export { setup, teardown } from '../lib/lifecycle.ts';

/**
 * Stress: climbs by steps to four times the expected load and stays there, to see how the API
 * degrades (pool saturation, event-loop lag) before it breaks. Degraded budget.
 */
export const options = {
  scenarios: {
    stress: {
      executor: 'ramping-arrival-rate',
      startRate: 5,
      timeUnit: '1s',
      preAllocatedVUs: 20,
      maxVUs: 150,
      stages: stages([
        [30, 20],
        [60, 20],
        [30, 50],
        [60, 50],
        [30, 80],
        [60, 80],
        [30, 0],
      ]),
    },
  },
  thresholds: degradedThresholds(),
  summaryTrendStats: SUMMARY_TREND_STATS,
};

export default (session: Session): void => {
  userJourney(sessionToken(session));
};
