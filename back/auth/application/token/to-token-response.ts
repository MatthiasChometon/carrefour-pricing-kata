import type { IssuedToken } from '../../domain/token/issued-token.type.ts';
import type { TokenResponse } from './token-response.type.ts';

/** HTTP sends the token as a bearer token; the domain only knows it was issued. */
export const toTokenResponse = ({ token, expiresInSeconds }: IssuedToken): TokenResponse => ({
  accessToken: token,
  tokenType: 'Bearer',
  expiresIn: expiresInSeconds,
});
