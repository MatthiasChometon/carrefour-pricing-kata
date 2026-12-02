import { HttpException } from '@nestjs/common';
import { DomainError } from '../../../domain/domain-error.ts';

/**
 * A deliberate answer of our own code: a business rule (DomainError) or an HTTP exception thrown
 * on purpose (validation, guards, the readiness probe's 503). Not a bug, so never reported.
 */
export const isExpectedError = (error: unknown): boolean =>
  error instanceof DomainError || error instanceof HttpException;
