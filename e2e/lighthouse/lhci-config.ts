import { BUDGETS } from './budgets.ts';

/**
 * `desktop` is the gate: Lighthouse's desktop preset, budgets as errors. `mobile` keeps the
 * default emulation (slow 4G, 4x CPU slowdown) as a warning: on a shared CI runner the slowdown
 * multiplies the runner's own noise, so it tracks the trend without failing the build.
 */
export type FormFactor = 'desktop' | 'mobile';

export type LhciConfigInput = {
  formFactor: FormFactor;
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
  formFactor,
  urls,
  chromePath,
  outputDirectory,
  extraHeaders,
}: LhciConfigInput): object => {
  const level = formFactor === 'desktop' ? 'error' : 'warn';
  return {
    ci: {
      collect: {
        url: urls,
        numberOfRuns: NUMBER_OF_RUNS,
        chromePath,
        settings: {
          ...(formFactor === 'desktop' ? { preset: 'desktop' } : {}),
          chromeFlags: '--headless=new --no-sandbox',
          // The Turnstile widget is a third party outside our budget, as in the browser specs.
          blockedUrlPatterns: ['*challenges.cloudflare.com*'],
          ...(extraHeaders === undefined ? {} : { extraHeaders }),
        },
      },
      assert: {
        assertions: {
          'largest-contentful-paint': [
            level,
            median({ maxNumericValue: BUDGETS.largestContentfulPaintMs }),
          ],
          'cumulative-layout-shift': [
            level,
            median({ maxNumericValue: BUDGETS.cumulativeLayoutShift }),
          ],
          'total-blocking-time': [level, median({ maxNumericValue: BUDGETS.totalBlockingTimeMs })],
          'categories:accessibility': [
            level,
            median({ minScore: BUDGETS.minimumAccessibilityScore }),
          ],
        },
      },
      upload: { target: 'filesystem', outputDir: outputDirectory },
    },
  };
};
