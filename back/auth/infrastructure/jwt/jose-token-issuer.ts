import { SignJWT } from 'jose';
import type { AuthenticatedUser } from '../../domain/token/authenticated-user.type.ts';
import type { IssuedToken } from '../../domain/token/issued-token.type.ts';
import { TokenIssuer } from '../../domain/token/token-issuer.ts';
import { JWT_ALGORITHM, JWT_AUDIENCE, JWT_ISSUER, JWT_TYPE } from './jwt.constants.ts';

export class JoseTokenIssuer extends TokenIssuer {
  private readonly key: Uint8Array;

  constructor(
    secret: string,
    private readonly ttlSeconds: number,
  ) {
    super();
    this.key = new TextEncoder().encode(secret);
  }

  async issue(user: AuthenticatedUser): Promise<IssuedToken> {
    const token = await new SignJWT({ role: user.role })
      .setProtectedHeader({ alg: JWT_ALGORITHM, typ: JWT_TYPE })
      .setSubject(user.id)
      .setIssuer(JWT_ISSUER)
      .setAudience(JWT_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${this.ttlSeconds}s`)
      .sign(this.key);
    return { token, expiresInSeconds: this.ttlSeconds };
  }
}
