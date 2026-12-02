import type { Event } from '@sentry/nestjs';
import { SENSITIVE_HEADERS } from './sensitive-headers.constants.ts';

type EventRequest = NonNullable<Event['request']>;

/**
 * Last line of defence before an event leaves the process: no credentials, no body (a login
 * carries a password), no cookies, no query string (it may carry an e-mail), no user.
 */
export const scrubEvent = <T extends Event>(event: T): T => {
  const scrubbed: T = { ...event };
  delete scrubbed.user;
  if (event.request !== undefined) {
    scrubbed.request = scrubRequest(event.request);
  }
  return scrubbed;
};

const scrubRequest = (request: EventRequest): EventRequest => ({
  ...(request.method === undefined ? {} : { method: request.method }),
  ...(request.url === undefined ? {} : { url: withoutQuery(request.url) }),
  ...(request.headers === undefined ? {} : { headers: withoutSensitive(request.headers) }),
});

const withoutQuery = (url: string): string => url.split('?', 1)[0] ?? url;

const withoutSensitive = (headers: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(headers).filter(([name]) => !SENSITIVE_HEADERS.has(name.toLowerCase())),
  );
