import { createParamDecorator, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';

/** What the JWT guard leaves on the request; only the subject matters here. */
type RequestWithSubject = Request & { user?: { id: string } };

/**
 * The id of the authenticated user (the JWT subject), recorded as the actor of a write. Lives next
 * to `@Roles` so that any slice can use both without depending on the auth slice.
 */
export const Actor = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const user = context.switchToHttp().getRequest<RequestWithSubject>().user;
  if (user === undefined) {
    throw new UnauthorizedException();
  }
  return user.id;
});
