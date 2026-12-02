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
 * Values that change from one run to the next, masked and never compared: the session end time
 * (computed per request) and when the daily statistics were refreshed (the seed's load time).
 */
export const dynamicContent = (page: Page): Locator[] => [
  page.getByText(/^Your session ends at /),
  page.getByText(/^Votre session se termine à /),
  page.getByText(/^Daily statistics refreshed on /),
  page.getByText(/^Statistiques quotidiennes actualisées le /),
];
