import { Injectable } from '@nestjs/common';
import { REFRESH_RATE_LIMIT } from '../report-http.constants.ts';
import { UserRateLimitGuard } from '../../../shared/application/http/security/user-rate-limit/user-rate-limit.guard.ts';

/** Two refreshes a minute per user: each one scans every applied rule. */
@Injectable()
export class RefreshRateLimitGuard extends UserRateLimitGuard {
  protected readonly rateLimit = REFRESH_RATE_LIMIT;
}
