/**
 * The client address in an X-Forwarded-For chain, given how many reverse proxies we run in front
 * of Next.js: each appends the address it received from, so the n-th entry from the right is the
 * last one a trusted proxy wrote. With no trusted proxy, every entry came from the client.
 */
export const trustedClientIp = (
  forwardedFor: string | null,
  trustedHops: number,
): string | undefined => {
  if (trustedHops === 0 || forwardedFor === null) {
    return undefined;
  }
  const entries = forwardedFor.split(',').map((entry) => entry.trim());
  const candidate = entries.length >= trustedHops ? entries.at(-trustedHops) : undefined;
  return candidate === undefined || candidate === '' ? undefined : candidate;
};
