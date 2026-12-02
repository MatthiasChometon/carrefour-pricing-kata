import { type PipeTransform } from '@nestjs/common';
import { RequestValidationException } from '../request-validation.exception.ts';
import { parseId } from './parse-id.ts';

/** A path id: the raw segment, a positive integer within the safe range. */
export class ParseIdPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    const id = typeof value === 'string' ? parseId(value) : undefined;
    if (id === undefined) {
      throw new RequestValidationException([
        { field: 'id', message: 'id must be a positive integer' },
      ]);
    }
    return id;
  }
}
