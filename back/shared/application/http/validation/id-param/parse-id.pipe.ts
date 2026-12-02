import { type PipeTransform } from '@nestjs/common';
import { RequestValidationException } from '../request-validation.exception.ts';

/** Digits only, no leading zero: rejects `1e3`, `0x10`, ` 5`, `+5` and `1.0` that `Number()` accepts. */
const ID_PATTERN = /^[1-9]\d*$/;

/** A path id: the raw segment, a positive integer within the safe range. */
export class ParseIdPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    const id = typeof value === 'string' && ID_PATTERN.test(value) ? Number(value) : Number.NaN;
    if (!Number.isSafeInteger(id)) {
      throw new RequestValidationException([
        { field: 'id', message: 'id must be a positive integer' },
      ]);
    }
    return id;
  }
}
