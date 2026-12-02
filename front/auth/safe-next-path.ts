import { routing } from '@/shared/i18n/routing';

const DELETE = 0x7f;
const LAST_CONTROL_CHARACTER = 0x1f;
const BACKSLASH = '\\';

/** Control characters, whitespace and backslashes: browsers drop or rewrite them in URLs. */
const isUnsafeCharacter = (character: string): boolean => {
  const code = character.charCodeAt(0);
  return (
    code <= LAST_CONTROL_CHARACTER ||
    code === DELETE ||
    /\s/.test(character) ||
    character === BACKSLASH
  );
};

const hasUnsafeCharacter = (value: string): boolean =>
  Array.from({ length: value.length }, (_unused, index) => value.charAt(index)).some(
    isUnsafeCharacter,
  );

/** A base that no real request can come from, so any other origin means the path left the site. */
const INTERNAL_ORIGIN = 'http://internal.invalid';

/** Pages that must never be the destination after signing in. */
const AUTH_PAGES = /^\/[^/]+\/(?:sign-in|session-expired)(?:\/|$)/;

const decodeOnce = (value: string): string | undefined => {
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
};

const hasKnownLocale = (pathname: string): boolean => {
  const [, first = ''] = pathname.split('/');
  return routing.locales.some((locale) => locale === first);
};

const looksSafe = (candidate: string, decoded: string): boolean =>
  candidate.startsWith('/') &&
  !decoded.startsWith('//') &&
  !hasUnsafeCharacter(candidate) &&
  !hasUnsafeCharacter(decoded);

/**
 * Where to go after signing in: only a localised page of this site that is not an auth page.
 * The value is checked raw and decoded once, then resolved against a fake origin, so tabs,
 * newlines, backslashes, `//host`, `/%2F` and absolute URLs all fall back.
 */
export const safeNextPath = (candidate: string, fallback: string): string => {
  const decoded = decodeOnce(candidate);
  if (decoded === undefined || !looksSafe(candidate, decoded)) {
    return fallback;
  }
  const url = new URL(candidate, INTERNAL_ORIGIN);
  const pathname = decodeOnce(url.pathname) ?? '';
  if (url.origin !== INTERNAL_ORIGIN || !hasKnownLocale(pathname) || AUTH_PAGES.test(pathname)) {
    return fallback;
  }
  return `${url.pathname}${url.search}${url.hash}`;
};
