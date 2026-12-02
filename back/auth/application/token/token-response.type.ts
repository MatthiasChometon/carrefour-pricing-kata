/** The body of `POST /auth/token`, in the OAuth 2 shape (RFC 6749 §5.1). */
export type TokenResponse = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
};
