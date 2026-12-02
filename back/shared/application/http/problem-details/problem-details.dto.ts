import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FieldErrorDto } from './field-error.dto.ts';
import type { ProblemDetails } from './problem-details.type.ts';

/** OpenAPI description of the `application/problem+json` body (RFC 9457). */
export class ProblemDetailsDto implements ProblemDetails {
  @ApiProperty({ example: 'about:blank' })
  readonly type!: string;

  @ApiProperty({ example: 'Bad Request' })
  readonly title!: string;

  @ApiProperty({ example: 400 })
  readonly status!: number;

  @ApiProperty({ example: 'The request is invalid.' })
  readonly detail!: string;

  @ApiProperty({ example: '/auth/token' })
  readonly instance!: string;

  @ApiProperty({ description: 'Request id, also sent in the x-request-id header and the logs.' })
  readonly correlationId!: string;

  @ApiPropertyOptional({ description: 'Stable machine-readable code of a business error.' })
  readonly code?: string;

  @ApiPropertyOptional({ type: [FieldErrorDto] })
  readonly errors?: FieldErrorDto[];

  @ApiPropertyOptional({
    type: [Number],
    description: 'Extension member of `unknown_products`: every requested id that does not exist.',
    example: [999998, 999999],
  })
  readonly productIds?: number[];
}
