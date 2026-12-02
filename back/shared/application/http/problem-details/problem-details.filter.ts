import { type ArgumentsHost, Catch, type ExceptionFilter, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { STATUS_CODES } from 'node:http';
import { readRequestId } from '../request-id/read-request-id.ts';
import type { ProblemDetails } from './problem-details.type.ts';
import { STATUS_INTERNAL_SERVER_ERROR, STATUS_UNAUTHORIZED } from './status-codes.constants.ts';
import { DomainError } from '../../../domain/domain-error.ts';
import { toProblem } from './to-problem.ts';
import { UNAVAILABLE_RETRY_AFTER_SECONDS } from './unavailable-retry-after.constants.ts';
import { withoutReservedMembers } from './without-reserved-members.ts';
import { PROBLEM_CONTENT_TYPE } from './problem-content-type.constants.ts';

/** The kata's "error-handling middleware": every error leaves as RFC 9457 problem+json. */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const { extensions, ...draft } = toProblem(exception);
    const problem: ProblemDetails = {
      ...withoutReservedMembers(extensions),
      type: 'about:blank',
      title: STATUS_CODES[draft.status] ?? 'Error',
      instance: request.path,
      correlationId: readRequestId(request),
      ...draft,
    };
    if (problem.status >= STATUS_INTERNAL_SERVER_ERROR) {
      this.logger.error(exception instanceof Error ? exception : new Error(String(exception)));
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
