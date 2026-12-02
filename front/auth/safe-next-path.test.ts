import { describe, expect, it } from 'vitest';
import { safeNextPath } from './safe-next-path';

describe('safeNextPath', () => {
  it('keeps a path of this site, query included', () => {
    expect(safeNextPath('/fr/rules?status=active', '/fr')).toBe('/fr/rules?status=active');
  });

  it.each([
    ['an empty value', ''],
    ['an absolute URL', 'https://evil.example/fr'],
    ['a protocol-relative URL', '//evil.example'],
    ['a backslash trick', '/\\evil.example'],
    ['the sign-in page itself', '/en/sign-in?next=/en'],
  ])('falls back on %s', (_label, candidate) => {
    expect(safeNextPath(candidate, '/en')).toBe('/en');
  });
});
