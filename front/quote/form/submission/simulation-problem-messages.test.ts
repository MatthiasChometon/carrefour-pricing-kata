import { describe, expect, it } from 'vitest';
import { catalogueMessage, inBothLocales } from '@/shared/testing/catalogue-message';
import { SIMULATION_ERROR_BY_CODE } from './simulation-problem';

const paths = [...new Set([...Object.values(SIMULATION_ERROR_BY_CODE), 'rejected'])].map(
  (error) => `Simulator.failures.${error}`,
);

describe('simulation refusal messages', () => {
  it.each(inBothLocales(paths))('%s has a message at %s', (locale, path) => {
    expect(catalogueMessage(locale, path)).toBeDefined();
  });
});
