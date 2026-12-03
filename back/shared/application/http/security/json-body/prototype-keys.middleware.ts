import { BadRequestException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const FORBIDDEN_KEY = '__proto__';

const holdsForbiddenKey = (value: unknown): boolean => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  return (
    Object.hasOwn(value, FORBIDDEN_KEY) ||
    Object.values(value).some((member) => holdsForbiddenKey(member))
  );
};

/**
 * Refuses a parsed JSON body holding a `__proto__` member at any depth. `JSON.parse` keeps it as
 * an own property; the DTO mapping would drop it silently, and a later object spread could turn
 * it into a prototype. A clear 400 is safer than a silent success.
 */
export const forbidPrototypeKeys = (
  request: Request,
  _response: Response,
  next: NextFunction,
): void => {
  if (holdsForbiddenKey(request.body)) {
    next(new BadRequestException('The request body must not contain a "__proto__" member.'));
    return;
  }
  next();
};
