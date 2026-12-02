import { ValidationPipe } from '@nestjs/common';
import { flattenValidationErrors } from './flatten-validation-errors.ts';
import { RequestValidationException } from './request-validation.exception.ts';

export const createValidationPipe = (): ValidationPipe =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => new RequestValidationException(flattenValidationErrors(errors)),
  });
