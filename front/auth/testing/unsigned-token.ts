const base64Url = (value: object): string =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

/** A JWT-shaped string with the given claims; the BFF only decodes, so no signature is needed. */
export const unsignedToken = (claims: Record<string, unknown>): string =>
  `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url(claims)}.signature`;
