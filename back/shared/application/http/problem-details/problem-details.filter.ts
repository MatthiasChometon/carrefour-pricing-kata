import { type ArgumentsHost, Catch, type ExceptionFilter, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { STATUS_CODES } from 'node:http';
import { DomainError } from '../../../domain/domain-error.ts';
import type { ConstraintProblems } from './constraint-problems/constraint-problems.ts';
import type { ErrorReporter } from '../../ports/error-reporting/error-reporter.ts';
import { shouldReport } from '../error-reporting/should-report.ts';
import { readRequestId } from '../request-id/read-request-id.ts';
import type { ProblemDetails } from './problem-document/problem-details.type.ts';
import {
  STATUS_INTERNAL_SERVER_ERROR,
  STATUS_UNAUTHORIZED,
} from './to-problem/status-codes.constants.ts';
import { toProblem } from './to-problem/to-problem.ts';
import { UNAVAILABLE_RETRY_AFTER_SECONDS } from './to-problem/unavailable-retry-after.constants.ts';
import { withoutReservedMembers } from './problem-document/without-reserved-members.ts';
import { PROBLEM_CONTENT_TYPE } from './problem-document/problem-content-type.constants.ts';

/**
 * The kata's "error-handling middleware": every error leaves as RFC 9457 problem+json. Unexpected
 * errors also go to the error reporter, tagged with the same id as the problem's `correlationId`.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  constructor(
    private readonly errorReporter: ErrorReporter,
    private readonly constraints: ConstraintProblems,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const { extensions, ...draft } = toProblem(exception, this.constraints);
    const correlationId = readRequestId(request);
    const problem: ProblemDetails = {
      ...withoutReservedMembers(extensions),
      type: 'about:blank',
      title: STATUS_CODES[draft.status] ?? 'Error',
      instance: request.path,
      correlationId,
      ...draft,
    };
    if (problem.status >= STATUS_INTERNAL_SERVER_ERROR) {
      this.logger.error(exception instanceof Error ? exception : new Error(String(exception)));
    }
    if (shouldReport(exception, problem.status)) {
      this.errorReporter.report(exception, {
        requestId: correlationId,
        method: request.method,
        path: request.path,
      });
    }
    if (problem.status === STATUS_UNAUTHORIZED) {
      response.setHeader('WWW-Authenticate', 'Bearer');
    }
    if (exception instanceof DomainError && exception.kind === 'unavailable') {
      response.setHeader('Retry-After', String(UNAVAILABLE_RETRY_AFTER_SECONDS));
    }
    response.status(problem.status).type(PROBLEM_CONTENT_TYPE).send(JSON.stringify(problem));
  }
}
