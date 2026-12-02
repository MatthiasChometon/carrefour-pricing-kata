import type { Response } from 'supertest';
import type { ProblemDetails } from '../../application/http/problem-details/problem-document/problem-details.type.ts';

/** supertest types every body as `any`; the e2e tests state the shape they expect instead. */
export const problemOf = (response: Response): ProblemDetails => response.body as ProblemDetails;
