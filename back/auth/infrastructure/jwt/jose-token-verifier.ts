import { jwtVerify } from 'jose';
import { isRole } from '../../domain/account/role.ts';
import type { AuthenticatedUser } from '../../domain/token/authenticated-user.type.ts';
import { TokenVerifier } from '../../domain/token/token-verifier.ts';
import { JWT_ALGORITHM, JWT_AUDIENCE, JWT_ISSUER, JWT_TYPE } from './jwt.constants.ts';

export class JoseTokenVerifier extends TokenVerifier {
  private readonly key: Uint8Array;

  constructor(secret: string) {
    super();
    this.key = new TextEncoder().encode(secret);
  }

  async verify(token: string): Promise<AuthenticatedUser | undefined> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: [JWT_ALGORITHM],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        typ: JWT_TYPE,
        requiredClaims: ['sub', 'exp'],
      });
      const role: unknown = payload['role'];
      if (payload.sub === undefined || !isRole(role)) {
        return undefined;
      }
      return { id: payload.sub, role };
    } catch {
      return undefined;
    }
  }
}
