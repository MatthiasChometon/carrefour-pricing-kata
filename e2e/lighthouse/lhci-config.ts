import { BUDGETS } from './budgets.ts';

export type LhciConfigInput = {
  urls: string[];
  chromePath: string;
  outputDirectory: string;
  /** Sent with every request, e.g. the session cookie of a signed-in page. */
  extraHeaders?: Record<string, string>;
};

const NUMBER_OF_RUNS = 3;

const median = (budget: Record<string, number>): object => ({
  ...budget,
  aggregationMethod: 'median-run',
});

/** A Lighthouse CI configuration (`lighthouserc`): collect, assert the budgets, keep reports. */
export const lhciConfig = ({
  urls,
  chromePath,
  outputDirectory,
  extraHeaders,
}: LhciConfigInput): object => ({
  ci: {
    collect: {
      url: urls,
      numberOfRuns: NUMBER_OF_RUNS,
      chromePath,
      settings: {
        chromeFlags: '--headless=new --no-sandbox',
        // The Turnstile widget is a third party outside our budget, as in the browser specs.
        blockedUrlPatterns: ['*challenges.cloudflare.com*'],
        ...(extraHeaders === undefined ? {} : { extraHeaders }),
      },
    },
    assert: {
      assertions: {
        'largest-contentful-paint': [
          'error',
          median({ maxNumericValue: BUDGETS.largestContentfulPaintMs }),
        ],
        'cumulative-layout-shift': [
          'error',
          median({ maxNumericValue: BUDGETS.cumulativeLayoutShift }),
        ],
        'total-blocking-time': ['error', median({ maxNumericValue: BUDGETS.totalBlockingTimeMs })],
        'categories:accessibility': [
          'error',
          median({ minScore: BUDGETS.minimumAccessibilityScore }),
        ],
      },
    },
    upload: { target: 'filesystem', outputDir: outputDirectory },
  },
});
