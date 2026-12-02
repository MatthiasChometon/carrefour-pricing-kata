import { expect, type Page } from '@playwright/test';

/** Google's "good" Interaction to Next Paint threshold, the front's UX budget (docs/testing.md). */
export const INP_BUDGET_MS = 200;

/** Starts recording Event Timing entries: the browser data INP is computed from. */
export const recordInteractions = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    const durations: number[] = [];
    Object.assign(window, { __e2eInteractionDurations: durations });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if ((entry as PerformanceEventTiming).interactionId > 0) durations.push(entry.duration);
      }
    }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  });
};

/**
 * Fails when the slowest recorded interaction (input to next paint) exceeds the budget. Entries
 * shorter than 16 ms are not reported by the browser, so an empty list means all were fast.
 */
export const expectInteractionWithinBudget = async (page: Page): Promise<void> => {
  // Event Timing entries are queued after the next paint: let one frame go by.
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0))),
  );
  const durations = await page.evaluate(
    () => (window as unknown as { __e2eInteractionDurations: number[] }).__e2eInteractionDurations,
  );
  expect(Math.max(0, ...durations)).toBeLessThanOrEqual(INP_BUDGET_MS);
};
