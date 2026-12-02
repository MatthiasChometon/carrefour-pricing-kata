import type { AuthenticatedUser } from './authenticated-user.type.ts';
import type { IssuedToken } from './issued-token.type.ts';

export abstract class TokenIssuer {
  abstract issue(user: AuthenticatedUser): Promise<IssuedToken>;
}
