import { type PipeTransform } from '@nestjs/common';
import { RequestValidationException } from './request-validation.exception.ts';

/**
 * A path id: a positive safe integer (the global pipe may already have turned the segment into a
 * number, `NaN` included, since the parameter is declared as a number).
 */
export class ParseIdPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    const id = typeof value === 'number' ? value : Number(value);
    if (!Number.isSafeInteger(id) || id < 1) {
      throw new RequestValidationException([
        { field: 'id', message: 'id must be a positive integer' },
      ]);
    }
    return id;
  }
}
