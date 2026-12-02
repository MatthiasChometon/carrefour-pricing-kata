import { type ExecutionContext, Injectable } from '@nestjs/common';
import { normalizeIp, ThrottlerGuard, type ThrottlerLimitDetail } from '@nestjs/throttler';
import type { Response } from 'express';
import { readClientIp } from '../client-ip/client-ip.store.ts';

/**
 * Counts per client IP as resolved by the client IP middleware (CF-Connecting-IP behind
 * Cloudflare, `req.ip` otherwise), IPv6 grouped per /64 like the stock guard.
 *
 * The throttler suffixes its headers with the throttler name (`Retry-After-login-ip`) except for
 * `default`; clients only know the standard `Retry-After`, so it is set whichever limit blocks.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(request: Record<string, unknown>): Promise<string> {
    return Promise.resolve(normalizeIp(readClientIp(request), this.ipv6SubnetPrefix));
  }

  protected override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    context
      .switchToHttp()
      .getResponse<Response>()
      .setHeader('Retry-After', String(detail.timeToBlockExpire));
    await super.throwThrottlingException(context, detail);
  }
}
