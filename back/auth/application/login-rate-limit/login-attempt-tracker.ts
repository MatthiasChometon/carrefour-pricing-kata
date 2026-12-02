import { EmailAddress } from '../../domain/account/email-address.ts';
import { readClientIp } from '../../../shared/application/http/client-ip/client-ip.store.ts';

const UNKNOWN = 'unknown';

const normaliseEmail = (body: unknown): string => {
  if (typeof body !== 'object' || body === null || !('email' in body)) {
    return UNKNOWN;
  }
  return typeof body.email === 'string' ? EmailAddress.of(body.email).value : UNKNOWN;
};

/**
 * Key of the `login-account` throttler: client IP and normalised e-mail. Guards run before the
 * validation pipe, so the body is read defensively. One office behind a shared IP no longer
 * locks every colleague out, while spraying e-mails from one IP hits the `login-ip` throttler.
 */
export const trackLoginAttempt = (request: Record<string, unknown>): string =>
  `${readClientIp(request)}|${normaliseEmail(request['body'])}`;
