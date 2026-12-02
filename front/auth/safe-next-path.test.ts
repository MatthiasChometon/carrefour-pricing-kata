import { describe, expect, it } from 'vitest';
import { safeNextPath } from './safe-next-path';

describe('safeNextPath', () => {
  it.each([
    ['a localised page with a query', '/fr/rules?status=active'],
    ['a locale home', '/en'],
    ['a page with a fragment', '/en/reports#top'],
  ])('keeps %s', (_label, candidate) => {
    expect(safeNextPath(candidate, '/en')).toBe(candidate);
  });

  it.each([
    ['an empty value', ''],
    ['a relative path', 'en/rules'],
    ['an absolute URL', 'https://evil.example/fr'],
    ['a javascript URL', 'javascript:alert(1)'],
    ['a protocol-relative URL', '//evil.example'],
    ['a backslash', '/\\evil.example'],
    ['a backslash after a locale', '/en/\\\\evil.example'],
    ['an encoded tab inside the path', '/en/%09rules'],
    ['an encoded backslash', '/%5Cevil.example'],
    ['a tab', '/\t/evil.example'],
    ['an encoded tab', '/%09/evil.example'],
    ['a newline', '/\n/evil.example'],
    ['an encoded newline', '/%0A/evil.example'],
    ['a space', '/ /evil.example'],
    ['an encoded slash', '/%2F/evil.example'],
    ['an encoded double slash', '/%2F%2Fevil.example'],
    ['a malformed escape', '/en/%E0%A4%A'],
    ['a path without a locale', '/rules'],
    ['an unknown locale', '/de/rules'],
    ['the sign-in page', '/en/sign-in?next=/en'],
    ['an encoded sign-in page', '/en/%73ign-in'],
    ['the session-expired handler', '/fr/session-expired'],
  ])('falls back on %s', (_label, candidate) => {
    expect(safeNextPath(candidate, '/en')).toBe('/en');
  });
});
