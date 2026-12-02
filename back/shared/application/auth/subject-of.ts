import { UnauthorizedException } from '@nestjs/common';
import type { RequestWithSubject } from './request-with-subject.type.ts';

/**
 * The id of the authenticated user (the JWT subject). Only read on routes the JWT guard already
 * let through, so a missing user is a wiring mistake, answered as an anonymous request.
 */
export const subjectOf = (request: RequestWithSubject): string => {
  if (request.user === undefined) {
    throw new UnauthorizedException();
  }
  return request.user.id;
};
