import type { CanActivate, ExecutionContext } from '@nestjs/common';
import {
  InjectThrottlerStorage,
  ThrottlerException,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import type { Response } from 'express';
import type { RequestWithSubject } from '../../../shared/application/auth/request-with-subject.type.ts';
import { subjectOf } from '../../../shared/application/auth/subject-of.ts';
import type { UserRateLimit } from './user-rate-limit.type.ts';

/**
 * A rate limit per user on one costly route. The global throttler runs before the JWT guard and
 * only knows the IP, which every user behind one proxy shares; a route guard runs after it, so it
 * keys on the token subject in the same throttler storage.
 */
export abstract class UserRateLimitGuard implements CanActivate {
  protected abstract readonly rateLimit: UserRateLimit;

  constructor(@InjectThrottlerStorage() private readonly storage: ThrottlerStorage) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const { name, limit, ttl } = this.rateLimit;
    const { isBlocked, timeToBlockExpire } = await this.storage.increment(
      `${name}:user:${subjectOf(http.getRequest<RequestWithSubject>())}`,
      ttl,
      limit,
      ttl,
      name,
    );
    if (isBlocked) {
      http.getResponse<Response>().setHeader('Retry-After', String(timeToBlockExpire));
      throw new ThrottlerException();
    }
    return true;
  }
}
