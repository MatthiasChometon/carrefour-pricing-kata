import { describe, expect, it } from 'vitest';
import { type CaptureException, SentryErrorReporter } from './sentry-error-reporter.ts';

describe('SentryErrorReporter', () => {
  it('captures the error tagged with the request id, no network involved', () => {
    const captured: Parameters<CaptureException>[] = [];
    const reporter = new SentryErrorReporter((error, context) => {
      captured.push([error, context]);
      return 'event-id';
    });
    const bug = new Error('boom');

    reporter.report(bug, { requestId: 'req-1', method: 'GET', path: '/quotes' });

    expect(captured).toEqual([
      [bug, { tags: { request_id: 'req-1', 'http.method': 'GET', 'http.route_path': '/quotes' } }],
    ]);
  });
});
