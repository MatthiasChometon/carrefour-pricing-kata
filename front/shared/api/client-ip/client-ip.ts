/**
 * Address of the browser, as proxy.ts left it: X-Forwarded-For holds one trusted entry, or the
 * socket address Next.js filled in. The right-most entry is taken in case anything appended.
 */
export const readClientIp = (headers: Pick<Headers, 'get'>): string | undefined => {
  const lastForwarded = headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  return lastForwarded === undefined || lastForwarded === '' ? undefined : lastForwarded;
};
