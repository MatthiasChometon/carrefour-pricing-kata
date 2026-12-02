import { ApiParam } from '@nestjs/swagger';

/** Documents the `:id` path segment read by `@IdParam()`, which Swagger cannot see by itself. */
export const ApiIdParam = (): MethodDecorator =>
  ApiParam({ name: 'id', schema: { type: 'integer', minimum: 1, example: 1 } });
