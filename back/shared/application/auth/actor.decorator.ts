import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { RequestWithSubject } from './request-with-subject.type.ts';
import { subjectOf } from './subject-of.ts';

/**
 * The id of the authenticated user (the JWT subject), recorded as the actor of a write. Lives next
 * to `@Roles` so that any slice can use both without depending on the auth slice.
 */
export const Actor = createParamDecorator((_data: unknown, context: ExecutionContext): string =>
  subjectOf(context.switchToHttp().getRequest<RequestWithSubject>()),
);
