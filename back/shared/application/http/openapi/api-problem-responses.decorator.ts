import { applyDecorators } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { ProblemDetailsDto } from '../problem-details/problem-document/problem-details.dto.ts';
import { PROBLEM_CONTENT_TYPE } from '../problem-details/problem-document/problem-content-type.constants.ts';
import type { ProblemStatus } from './problem-status.type.ts';

/**
 * Documents the error answers of a route as `application/problem+json` documents, one entry per
 * status, so that every error schema in the contract is the same `ProblemDetails`.
 */
export const ApiProblemResponses = (
  responses: Readonly<Partial<Record<ProblemStatus, string>>>,
): MethodDecorator & ClassDecorator =>
  applyDecorators(
    ApiExtraModels(ProblemDetailsDto),
    ...Object.entries(responses).map(([status, description]) =>
      ApiResponse({
        status: Number(status),
        description,
        content: {
          [PROBLEM_CONTENT_TYPE]: { schema: { $ref: getSchemaPath(ProblemDetailsDto) } },
        },
      }),
    ),
  );
