import { BadRequestException } from '@nestjs/common';
import type { FieldError } from '../problem-details/problem-document/field-error.type.ts';

export class RequestValidationException extends BadRequestException {
  constructor(readonly errors: FieldError[]) {
    super('The request is invalid.');
  }
}
