import { HttpException, HttpStatus } from '@nestjs/common';
import { DomainError } from '../../../../domain/domain-error.ts';
import type { ConstraintProblems } from '../constraint-problems/constraint-problems.ts';
import { DOMAIN_ERROR_STATUS } from './domain-error-status.constants.ts';
import { INTERNAL_ERROR_DETAIL } from './internal-error.constants.ts';
import { isBodyParserError, mapBodyParserError } from './map-body-parser-error.ts';
import { mapHttpException } from './map-http-exception.ts';
import { mapPostgresError } from '../postgres-errors/map-postgres-error.ts';
import { isPostgresError } from '../postgres-errors/postgres-error.type.ts';
import type { ProblemDraft, ProblemExtensions } from '../problem-document/problem-details.type.ts';

/** Single place where any thrown value becomes an HTTP problem. Unknown errors never leak. */
export const toProblem = (exception: unknown, constraints: ConstraintProblems): ProblemDraft => {
  if (exception instanceof DomainError) {
    return {
      status: DOMAIN_ERROR_STATUS[exception.kind],
      detail: exception.message,
      code: exception.code,
      ...withExtensions(exception.extensions),
    };
  }
  if (exception instanceof HttpException) {
    return mapHttpException(exception);
  }
  if (isPostgresError(exception)) {
    return mapPostgresError(exception, constraints) ?? internalError();
  }
  if (isBodyParserError(exception)) {
    return mapBodyParserError(exception);
  }
  return internalError();
};

/** Only errors that carry extensions get the key, so the others keep their exact shape. */
const withExtensions = (extensions: ProblemExtensions): { extensions?: ProblemExtensions } =>
  Object.keys(extensions).length > 0 ? { extensions } : {};

const internalError = (): ProblemDraft => ({
  status: HttpStatus.INTERNAL_SERVER_ERROR,
  detail: INTERNAL_ERROR_DETAIL,
});
