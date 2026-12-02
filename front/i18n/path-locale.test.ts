import { describe, expect, it } from 'vitest';
import { pathLocale } from './path-locale';

describe('pathLocale', () => {
  it('reads the supported locale prefix of a path', () => {
    expect(pathLocale('/fr/rules/12')).toBe('fr');
    expect(pathLocale('/en')).toBe('en');
  });

  it('ignores a path without a supported prefix', () => {
    expect(pathLocale('/de/rules')).toBeUndefined();
    expect(pathLocale('/')).toBeUndefined();
  });
});
