import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import {
  InjectThrottlerStorage,
  ThrottlerException,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import type { Response } from 'express';
import type { RequestWithSubject } from '../../shared/application/auth/request-with-subject.type.ts';
import { subjectOf } from '../../shared/application/auth/subject-of.ts';
import { REFRESH_RATE_LIMIT } from './report-http.constants.ts';

/**
 * Two refreshes a minute per user. The global throttler runs before the JWT guard and only knows
 * the IP, which every user behind one proxy shares; this route guard runs after it, so it keys
 * on the token subject in the same throttler storage.
 */
@Injectable()
export class RefreshRateLimitGuard implements CanActivate {
  constructor(@InjectThrottlerStorage() private readonly storage: ThrottlerStorage) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const { name, limit, ttl } = REFRESH_RATE_LIMIT;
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
