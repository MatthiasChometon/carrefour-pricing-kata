import type { AuthenticatedUser } from '../domain/token/authenticated-user.type.ts';
import type { IssuedToken } from '../domain/token/issued-token.type.ts';
import { TokenIssuer } from '../domain/token/token-issuer.ts';

export class FakeTokenIssuer extends TokenIssuer {
  issue(user: AuthenticatedUser): Promise<IssuedToken> {
    return Promise.resolve({ token: `token-for-${user.id}-${user.role}`, expiresInSeconds: 900 });
  }
}
