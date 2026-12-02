import { NotFoundException } from '@nestjs/common';
import type { ErrorEvent } from '@sentry/nestjs';
import { describe, expect, it } from 'vitest';
import { DomainError } from '../../../domain/domain-error.ts';
import { beforeSend, buildSentryOptions } from './sentry-options.ts';

class RuleBrokenError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'rule_broken';
}

const errorEvent = (): ErrorEvent => ({
  type: undefined,
  event_id: 'e1',
  request: { headers: { authorization: 'Bearer x' }, data: '{"password":"p"}' },
});

describe('Sentry options', () => {
  it('sends an unexpected error, scrubbed', () => {
    expect(beforeSend(errorEvent(), { originalException: new TypeError('bug') })).toEqual({
      type: undefined,
      event_id: 'e1',
      request: { headers: {} },
    });
  });

  it('drops domain errors and HTTP exceptions, whoever captured them', () => {
    expect(beforeSend(errorEvent(), { originalException: new RuleBrokenError('no') })).toBeNull();
    expect(beforeSend(errorEvent(), { originalException: new NotFoundException() })).toBeNull();
  });

  it('collects no personal data and keeps the configured release and sample rate', () => {
    const options = buildSentryOptions({
      enabled: true,
      dsn: 'https://public@o0.ingest.sentry.io/1',
      environment: 'production',
      release: undefined,
      tracesSampleRate: 0.1,
    });

    expect(options).toMatchObject({
      dsn: 'https://public@o0.ingest.sentry.io/1',
      environment: 'production',
      tracesSampleRate: 0.1,
      dataCollection: { userInfo: false, cookies: false, httpBodies: [], urlQueryParams: false },
    });
    expect(options).not.toHaveProperty('release');
  });
});
