import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ParseIdPipe } from './parse-id.pipe.ts';

const RawPathParam = createParamDecorator(
  (name: string, context: ExecutionContext): unknown =>
    context.switchToHttp().getRequest<Request>().params[name],
);

/**
 * The `:id` path segment as a positive integer. A custom decorator on purpose: the global
 * ValidationPipe skips custom parameters, so ParseIdPipe sees the raw string instead of the
 * `Number()` conversion `@Param` would get (which turns `1e3` into 1000).
 */
export const IdParam = (): ParameterDecorator => RawPathParam('id', ParseIdPipe);
