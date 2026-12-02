import type { AuthenticatedUser } from './authenticated-user.type.ts';

export abstract class TokenVerifier {
  /** The token's user, or `undefined` for any invalid, expired or tampered token. */
  abstract verify(token: string): Promise<AuthenticatedUser | undefined>;
}
