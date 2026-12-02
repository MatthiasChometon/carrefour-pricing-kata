import type { ProblemDraft } from '../problem-document/problem-details.type.ts';

/** The members of the `http-errors` error raised by the Express body parser. */
type BodyParserError = Error & { type: string; status: number; expose: true };

const DETAILS: Readonly<Record<string, string>> = {
  'entity.parse.failed': 'The request body is not valid JSON.',
  'entity.too.large': 'The request body is too large.',
};

export const isBodyParserError = (error: unknown): error is BodyParserError =>
  error instanceof Error &&
  'type' in error &&
  typeof error.type === 'string' &&
  'status' in error &&
  typeof error.status === 'number' &&
  'expose' in error &&
  error.expose === true;

export const mapBodyParserError = (error: BodyParserError): ProblemDraft => ({
  status: error.status,
  detail: DETAILS[error.type] ?? 'The request body cannot be read.',
});
