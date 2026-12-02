import { type CanActivate, type ExecutionContext, ForbiddenException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../../shared/application/auth/auth-metadata.constants.ts';
import type { Role } from '../../shared/domain/role.ts';
import type { AuthenticatedRequest } from './authenticated-request.type.ts';

/** Runs after JwtGuard: a route tagged @Roles(...) is reserved to those roles. */
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<readonly Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (roles === undefined) {
      return true;
    }
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (user === undefined || !roles.includes(user.role)) {
      throw new ForbiddenException('Your role does not allow this action.');
    }
    return true;
  }
}
