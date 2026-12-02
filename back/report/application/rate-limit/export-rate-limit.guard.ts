import { Injectable } from '@nestjs/common';
import { EXPORT_RATE_LIMIT } from '../report-http.constants.ts';
import { UserRateLimitGuard } from '../../../shared/application/http/security/user-rate-limit/user-rate-limit.guard.ts';

/** Two exports a minute per user: each one runs a load job per day. */
@Injectable()
export class ExportRateLimitGuard extends UserRateLimitGuard {
  protected readonly rateLimit = EXPORT_RATE_LIMIT;
}
