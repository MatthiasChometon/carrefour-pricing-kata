import { SetMetadata } from '@nestjs/common';
import { LOGIN_RATE_LIMITED_KEY } from './login-rate-limit-metadata.constants.ts';

/** Opts a route into the `login-ip` and `login-account` throttlers, on top of the global one. */
export const LoginRateLimited = (): MethodDecorator => SetMetadata(LOGIN_RATE_LIMITED_KEY, true);
