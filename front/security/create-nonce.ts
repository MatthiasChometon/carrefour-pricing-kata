const NONCE_BYTES = 16;

/** A fresh, unguessable value for the CSP nonce of one response: 128 random bits in base64. */
export const createNonce = (): string =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(NONCE_BYTES))));
