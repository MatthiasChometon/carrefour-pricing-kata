/** The scheme is case-insensitive (RFC 9110 section 11.1); the token itself is not. */
const BEARER = /^Bearer ([A-Za-z0-9\-_.]+)$/i;

export const readBearerToken = (authorization: string | undefined): string | undefined =>
  BEARER.exec(authorization ?? '')?.[1];
