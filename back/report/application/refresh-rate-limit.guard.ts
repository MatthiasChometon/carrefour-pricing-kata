import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import {
  InjectThrottlerStorage,
  ThrottlerException,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { REFRESH_RATE_LIMIT } from './report-http.constants.ts';

/** What the JWT guard leaves on the request; only the subject matters here. */
type RequestWithSubject = Request & { user?: { id: string } };

/**
 * Two refreshes a minute per user. The global throttler runs before the JWT guard and only knows
 * the IP, which every user behind one proxy shares; this route guard runs after it, so it keys
 * on the token subject (on the IP when there is none) in the same throttler storage.
 */
@Injectable()
export class RefreshRateLimitGuard implements CanActivate {
  constructor(@InjectThrottlerStorage() private readonly storage: ThrottlerStorage) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const { name, limit, ttl } = REFRESH_RATE_LIMIT;
    const { isBlocked, timeToBlockExpire } = await this.storage.increment(
      `${name}:${trackerOf(http.getRequest<RequestWithSubject>())}`,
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

const trackerOf = (request: RequestWithSubject): string =>
  request.user === undefined ? `ip:${request.ip ?? 'unknown'}` : `user:${request.user.id}`;
