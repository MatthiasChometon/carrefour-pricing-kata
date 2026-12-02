/** A fresh, unguessable value for the CSP nonce of one response. */
export const createNonce = (): string => Buffer.from(crypto.randomUUID()).toString('base64');
