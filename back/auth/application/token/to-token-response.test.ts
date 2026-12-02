import { describe, expect, it } from 'vitest';
import { toTokenResponse } from './to-token-response.ts';

describe('toTokenResponse', () => {
  it('sends the issued token as a bearer token with its lifetime', () => {
    expect(toTokenResponse({ token: 'signed.jwt.token', expiresInSeconds: 900 })).toEqual({
      accessToken: 'signed.jwt.token',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
  });
});
