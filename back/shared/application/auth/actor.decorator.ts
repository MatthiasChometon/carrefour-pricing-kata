import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { RequestWithSubject } from './request-with-subject.type.ts';
import { subjectOf } from './subject-of.ts';

/**
 * The id of the authenticated user (the JWT subject), recorded as the actor of a write. It only
 * knows a subject id, no role, so it stays technical and lives in shared (`@Roles` belongs to auth).
 */
export const Actor = createParamDecorator((_data: unknown, context: ExecutionContext): string =>
  subjectOf(context.switchToHttp().getRequest<RequestWithSubject>()),
);
