import type { Event } from '@sentry/nestjs';
import { describe, expect, it } from 'vitest';
import { scrubEvent } from './scrub-event.ts';

describe('scrubEvent', () => {
  it('drops credentials, the body, cookies, the query string and the visitor IP', () => {
    const event: Event = {
      event_id: 'e1',
      user: { ip_address: '198.51.100.7' },
      request: {
        method: 'POST',
        url: 'https://api.oneprice.example/auth/token?email=manager@oneprice.example',
        query_string: 'email=manager@oneprice.example',
        data: '{"email":"manager@oneprice.example","password":"hunter2"}',
        cookies: { session: 'abc' },
        headers: {
          Authorization: 'Bearer eyJhbGciOi',
          cookie: 'session=abc',
          'cf-connecting-ip': '198.51.100.7',
          'x-forwarded-for': '198.51.100.7',
          'x-request-id': 'req-1',
          'user-agent': 'curl/8',
        },
      },
    };

    expect(scrubEvent(event)).toEqual({
      event_id: 'e1',
      request: {
        method: 'POST',
        url: 'https://api.oneprice.example/auth/token',
        headers: { 'x-request-id': 'req-1', 'user-agent': 'curl/8' },
      },
    });
  });

  it('leaves an event without request untouched', () => {
    expect(scrubEvent({ event_id: 'e2', message: 'boom' })).toEqual({
      event_id: 'e2',
      message: 'boom',
    });
  });
});
