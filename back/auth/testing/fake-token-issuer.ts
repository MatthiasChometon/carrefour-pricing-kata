import type { AuthenticatedUser } from '../domain/authenticated-user.type.ts';
import type { IssuedToken } from '../domain/issued-token.type.ts';
import { TokenIssuer } from '../domain/token-issuer.ts';

export class FakeTokenIssuer extends TokenIssuer {
  issue(user: AuthenticatedUser): Promise<IssuedToken> {
    return Promise.resolve({ token: `token-for-${user.id}-${user.role}`, expiresInSeconds: 900 });
  }
}
