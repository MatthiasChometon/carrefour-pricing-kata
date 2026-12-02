import { createParamDecorator, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedRequest } from './authenticated-request.type.ts';

/** The id of the authenticated user (the JWT subject), recorded as the actor of a write. */
export const Actor = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
  if (user === undefined) {
    throw new UnauthorizedException();
  }
  return user.id;
});
