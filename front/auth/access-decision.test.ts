import { describe, expect, it } from 'vitest';
import { decideAccess } from './access-decision';

describe('decideAccess', () => {
  it('sends a visitor without session to sign-in, remembering the page', () => {
    expect(decideAccess({ pathname: '/fr/rules', search: '?page=2', hasSession: false })).toEqual({
      kind: 'redirect',
      to: '/fr/sign-in?next=%2Ffr%2Frules%3Fpage%3D2',
    });
  });

  it('protects the home page of each locale', () => {
    expect(decideAccess({ pathname: '/en', search: '', hasSession: false })).toEqual({
      kind: 'redirect',
      to: '/en/sign-in?next=%2Fen',
    });
  });

  it.each(['/en/sign-in', '/fr/session-expired'])('lets anyone reach %s', (pathname) => {
    expect(decideAccess({ pathname, search: '', hasSession: false })).toEqual({
      kind: 'continue',
    });
  });

  it('sends a signed-in user away from sign-in, to home', () => {
    expect(decideAccess({ pathname: '/fr/sign-in', search: '', hasSession: true })).toEqual({
      kind: 'redirect',
      to: '/fr',
    });
  });

  it('lets a signed-in user through', () => {
    expect(decideAccess({ pathname: '/en/rules', search: '', hasSession: true })).toEqual({
      kind: 'continue',
    });
  });

  it.each(['/', '/rules', '/de/rules'])(
    'leaves %s to the locale redirect, checked on the next request',
    (pathname) => {
      expect(decideAccess({ pathname, search: '', hasSession: false })).toEqual({
        kind: 'continue',
      });
    },
  );

  it('does not mistake a page starting like sign-in for it', () => {
    expect(decideAccess({ pathname: '/en/sign-inside', search: '', hasSession: false })).toEqual({
      kind: 'redirect',
      to: '/en/sign-in?next=%2Fen%2Fsign-inside',
    });
  });
});
