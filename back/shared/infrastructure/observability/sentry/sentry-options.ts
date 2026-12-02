import type { ErrorEvent, EventHint, NodeOptions } from '@sentry/nestjs';
import { isExpectedError } from '../../../application/ports/error-reporting/is-expected-error.ts';
import type { SentryConfig } from '../../config/sentry-config.type.ts';
import { PRIVATE_DATA_COLLECTION } from './private-data-collection.constants.ts';
import { scrubEvent } from '../scrub-event.ts';

type EnabledSentryConfig = Extract<SentryConfig, { enabled: true }>;

/**
 * Drops what is not a bug (a domain error or an HTTP exception, whoever captured it) and scrubs
 * the rest. The filter only reports unexpected errors already; this guards the SDK's own captures.
 */
export const beforeSend = (event: ErrorEvent, hint: EventHint): ErrorEvent | null =>
  isExpectedError(hint.originalException) ? null : scrubEvent(event);

/**
 * Sentry.init options: no personal data collected (SDK 11 replaced `sendDefaultPii: false` by
 * `dataCollection`, which also covers spans), and every error event scrubbed again before it
 * leaves.
 */
export const buildSentryOptions = ({
  dsn,
  environment,
  release,
  tracesSampleRate,
}: EnabledSentryConfig): NodeOptions => ({
  dsn,
  environment,
  ...(release === undefined ? {} : { release }),
  tracesSampleRate,
  dataCollection: PRIVATE_DATA_COLLECTION,
  beforeSend,
});
