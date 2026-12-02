/**
 * Where to go after signing in: only a path of this site. Anything else (absolute URL,
 * protocol-relative `//host`, backslash tricks, sign-in itself) falls back, so the `next`
 * parameter can never send someone to another origin.
 */
export const safeNextPath = (candidate: string, fallback: string): string => {
  const isSameSitePath =
    candidate.startsWith('/') && !candidate.startsWith('//') && !candidate.includes('\\');
  const isSignIn = /^\/[a-z]{2}\/sign-in(?:[/?#]|$)/.test(candidate);
  return isSameSitePath && !isSignIn ? candidate : fallback;
};
