import { type CanActivate, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../../../shared/application/http/access-control/access-control-metadata.constants.ts';
import type { TokenVerifier } from '../../../domain/token/token-verifier.ts';
import type { AuthenticatedRequest } from './authenticated-request.type.ts';
import { readBearerToken } from './read-bearer-token.ts';

/** Global guard: every route needs a valid bearer token unless it is marked @Public(). */
export class JwtGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic === true) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readBearerToken(request.headers.authorization);
    const user = token === undefined ? undefined : await this.tokens.verify(token);
    if (user === undefined) {
      throw new UnauthorizedException('A valid bearer token is required.');
    }
    request.user = user;
    return true;
  }
}
