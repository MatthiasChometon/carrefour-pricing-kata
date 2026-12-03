import type { Locator, Page, ViewportSize } from '@playwright/test';

/** Phone (the narrowest the layout supports), tablet and desktop. */
export const VIEWPORTS: Record<'phone' | 'tablet' | 'desktop', ViewportSize> = {
  phone: { width: 360, height: 780 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
};

export const COLOUR_SCHEMES = ['light', 'dark'] as const;

/** Browser clock of every screenshot, so nothing computed in the page drifts between runs. */
const FROZEN_NOW = new Date('2026-06-15T09:30:00+02:00');

/** Baselines are rendered in the pinned Playwright Linux image only (docs/testing.md). */
export const SCREENSHOTS_PLATFORM = 'linux';

/** Freezes the browser clock before the page loads. */
export const freezeClock = async (page: Page): Promise<void> => {
  await page.clock.setFixedTime(FROZEN_NOW);
};

/**
 * The whole row of a text whose width changes between runs: masking the text alone would draw a
 * mask box as wide as that run's text, which is itself a pixel difference.
 */
const rowOf = (text: Locator): Locator =>
  // The row has no role or label of its own; this only masks, it asserts nothing about the page.
  // eslint-disable-next-line playwright/no-raw-locators
  text.locator('..');

/**
 * Values that change from one run to the next, masked and never compared: the session end time
 * (computed per request), when the daily statistics were refreshed (the seed's load time, whose
 * digits change the line's width, so its full-width row is masked, refresh button included) and
 * when a rule's history entries were written (the seed's load time too, in a fixed-width box).
 */
export const dynamicContent = (page: Page): Locator[] => [
  page.getByText(/^Your session ends at /),
  page.getByText(/^Votre session se termine à /),
  rowOf(page.getByText(/^Daily statistics refreshed on /)),
  rowOf(page.getByText(/^Statistiques quotidiennes actualisées le /)),
  // A date has no role of its own; this only masks, it asserts nothing about the page.
  // eslint-disable-next-line playwright/no-raw-locators
  page.getByRole('region', { name: /^(History|Historique) / }).locator('time'),
];
