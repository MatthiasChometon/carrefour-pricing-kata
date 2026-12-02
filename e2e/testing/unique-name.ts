import { randomUUID } from 'node:crypto';
import type { TestInfo } from '@playwright/test';

/**
 * A name only this test, in this browser project, worker and attempt, writes: specs run fully in
 * parallel against one database, which keeps the rows of earlier runs.
 */
export const uniqueName = (prefix: string, testInfo: TestInfo): string =>
  [
    prefix,
    testInfo.project.name,
    `w${String(testInfo.parallelIndex)}`,
    `r${String(testInfo.retry)}`,
    randomUUID().slice(0, 8),
  ].join(' ');
