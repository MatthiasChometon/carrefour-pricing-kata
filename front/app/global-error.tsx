'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import './globals.css';
import { GLOBAL_ERROR_MESSAGES } from '@/shared/i18n/messages/global-error-messages';
import { PageMain } from '@/shared/ui/page/page-main';

const { en, fr } = GLOBAL_ERROR_MESSAGES;

/**
 * Last resort when the root layout itself fails: no i18n provider exists at that point, so both
 * languages are shown, from a tiny dedicated message file rather than the whole catalogues.
 */
const GlobalError = ({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.JSX.Element => {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="grid min-h-dvh place-items-center p-4">
        <PageMain width="narrow" className="grid gap-4 p-0 text-center">
          <h1 className="text-2xl font-semibold">{en.title}</h1>
          <p lang="fr" className="text-muted-foreground">
            {fr.title}
          </p>
          <div>
            <button type="button" onClick={reset} className="rounded-md border px-4 py-2">
              {en.retry} / <span lang="fr">{fr.retry}</span>
            </button>
          </div>
        </PageMain>
      </body>
    </html>
  );
};

export default GlobalError;
