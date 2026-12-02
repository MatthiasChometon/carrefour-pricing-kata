import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LOGIN_RATE_LIMITED_KEY } from './login-rate-limit-metadata.constants.ts';

const reflector = new Reflector();

/** `skipIf` of the login throttlers: they count only on routes marked @LoginRateLimited(). */
export const skipUnlessLoginRoute = (context: ExecutionContext): boolean =>
  reflector.get<boolean | undefined>(LOGIN_RATE_LIMITED_KEY, context.getHandler()) !== true;
