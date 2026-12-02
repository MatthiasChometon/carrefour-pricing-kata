/**
 * Lab budgets on the production build (docs/testing.md). Lighthouse loads pages without user
 * input, so INP (200 ms at most) is held by Total Blocking Time, its lab proxy, and measured on
 * real interactions by specs/non-functional/interaction-latency.e2e.test.ts.
 */
export const BUDGETS = {
  largestContentfulPaintMs: 2_500,
  cumulativeLayoutShift: 0.1,
  totalBlockingTimeMs: 200,
  minimumAccessibilityScore: 0.95,
} as const;
