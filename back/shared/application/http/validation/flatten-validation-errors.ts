import type { ValidationError } from '@nestjs/common';
import type { FieldError } from '../problem-details/problem-document/field-error.type.ts';

export const flattenValidationErrors = (
  errors: readonly ValidationError[],
  parentPath = '',
): FieldError[] =>
  errors.flatMap((error) => {
    const field = parentPath === '' ? error.property : `${parentPath}.${error.property}`;
    const own = Object.values(error.constraints ?? {}).map((message) => ({ field, message }));
    return [...own, ...flattenValidationErrors(error.children ?? [], field)];
  });
