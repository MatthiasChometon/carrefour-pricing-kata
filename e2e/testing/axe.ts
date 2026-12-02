import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** WCAG 2.0, 2.1 and 2.2, levels A and AA: the bar the back-office commits to. */
export const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

type Violation = { id: string; impact: string | null | undefined; nodes: string[] };

/**
 * Scans the page as it is now (or only the `scope` selector) with axe-core and fails on any WCAG
 * 2.2 AA violation, listing the rule, the elements and why, so the report says what to fix.
 */
export const expectNoAxeViolations = async (page: Page, scope?: string): Promise<void> => {
  await test.step(`axe scan of ${new URL(page.url()).pathname}`, async () => {
    const builder = new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS);
    const results = await (scope === undefined ? builder : builder.include(scope)).analyze();
    const violations: Violation[] = results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => `${node.html}\n${node.failureSummary ?? ''}`),
    }));
    expect(violations).toEqual([]);
  });
};
