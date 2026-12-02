/**
 * Address of the browser as the last hop in front of the BFF saw it: the right-most
 * X-Forwarded-For entry (appended by our own ingress, or set by Next.js from the socket when the
 * header is absent), then X-Real-IP. Entries further left are written by the client: never trusted.
 */
export const readClientIp = (headers: Pick<Headers, 'get'>): string | undefined => {
  const lastForwarded = headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  if (lastForwarded !== undefined && lastForwarded !== '') {
    return lastForwarded;
  }
  const realIp = headers.get('x-real-ip')?.trim();
  return realIp === undefined || realIp === '' ? undefined : realIp;
};
