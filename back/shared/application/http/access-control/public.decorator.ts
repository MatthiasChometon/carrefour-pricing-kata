import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiSecurity } from '@nestjs/swagger';
import { IS_PUBLIC_KEY } from './access-control-metadata.constants.ts';

/**
 * Opts a controller or a route out of the global JWT guard: every route is private otherwise.
 * The empty security requirement tells the OpenAPI contract that no token is needed either.
 */
export const Public = (): MethodDecorator & ClassDecorator =>
  applyDecorators(SetMetadata(IS_PUBLIC_KEY, true), ApiSecurity({}));
