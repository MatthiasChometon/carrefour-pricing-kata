import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type LighthouseResult = { requestedUrl: string; finalDisplayedUrl?: string; finalUrl?: string };

/**
 * Fails when an audit ended on another page than the one requested: an expired or refused session
 * redirects a signed-in page to the sign-in page, which would then be audited in its place.
 * `resultsDirectory` is where `lhci collect` writes its `lhr-*.json` files.
 */
export const assertEveryAuditLanded = (resultsDirectory: string): void => {
  const redirected = readdirSync(resultsDirectory)
    .filter((file) => file.startsWith('lhr-') && file.endsWith('.json'))
    .map(
      (file) => JSON.parse(readFileSync(join(resultsDirectory, file), 'utf8')) as LighthouseResult,
    )
    .filter((result) => (result.finalDisplayedUrl ?? result.finalUrl) !== result.requestedUrl)
    .map(
      (result) => `${result.requestedUrl} → ${result.finalDisplayedUrl ?? result.finalUrl ?? '?'}`,
    );
  if (redirected.length > 0) {
    throw new Error(`Lighthouse audited another page than requested:\n${redirected.join('\n')}`);
  }
};
