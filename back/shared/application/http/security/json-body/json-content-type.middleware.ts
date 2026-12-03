import { UnsupportedMediaTypeException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const isEmpty = (request: Request): boolean => request.headers['content-length'] === '0';

/**
 * A request body must be JSON: any other media type is a 415, before the JSON parser would let it
 * through unread and the validation would blame the fields. A request without a body passes, and
 * so does an empty one (`Content-Length: 0`, what a client sends for a bodiless POST).
 */
export const requireJsonBody = (
  request: Request,
  _response: Response,
  next: NextFunction,
): void => {
  if (!isEmpty(request) && request.is('application/json') === false) {
    next(new UnsupportedMediaTypeException('The request body must be application/json.'));
    return;
  }
  next();
};
