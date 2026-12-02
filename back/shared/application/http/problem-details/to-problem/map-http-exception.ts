import type { HttpException } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { RequestValidationException } from '../../validation/request-validation.exception.ts';
import { INTERNAL_ERROR_DETAIL } from './internal-error.constants.ts';
import type { ProblemDraft } from '../problem-document/problem-details.type.ts';
import {
  STATUS_INTERNAL_SERVER_ERROR,
  STATUS_SERVICE_UNAVAILABLE,
} from './status-codes.constants.ts';

export const mapHttpException = (exception: HttpException): ProblemDraft => {
  const status = exception.getStatus();
  if (exception instanceof RequestValidationException) {
    return { status, detail: exception.message, errors: exception.errors };
  }
  if (exception instanceof ThrottlerException) {
    return { status, detail: 'Too many requests, retry later.' };
  }
  if (status >= STATUS_INTERNAL_SERVER_ERROR && status !== STATUS_SERVICE_UNAVAILABLE) {
    return { status, detail: INTERNAL_ERROR_DETAIL };
  }
  return { status, detail: readMessage(exception) };
};

const readMessage = (exception: HttpException): string => {
  const response = exception.getResponse();
  if (typeof response === 'string') {
    return response;
  }
  const message = 'message' in response ? response.message : undefined;
  if (Array.isArray(message)) {
    return message.join('; ');
  }
  return typeof message === 'string' ? message : exception.message;
};
