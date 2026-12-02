import { describe, expect, it } from 'vitest';
import { createNonce } from './create-nonce';

describe('createNonce', () => {
  it('encodes 16 random bytes in base64', () => {
    const nonce = createNonce();

    expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(atob(nonce)).toHaveLength(16);
  });

  it('never repeats', () => {
    const nonces = new Set(Array.from({ length: 100 }, createNonce));

    expect(nonces.size).toBe(100);
  });
});
