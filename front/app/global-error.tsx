'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import './globals.css';

/**
 * Last resort when the root layout itself fails: no i18n provider exists at that point, so both
 * catalogues' texts are shown, read statically from the message files.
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
        <main id="main" className="grid max-w-xl gap-4 text-center">
          <h1 className="text-2xl font-semibold">{en.Errors.errorTitle}</h1>
          <p lang="fr" className="text-muted-foreground">
            {fr.Errors.errorTitle}
          </p>
          <div>
            <button type="button" onClick={reset} className="rounded-md border px-4 py-2">
              {en.Errors.retry} / <span lang="fr">{fr.Errors.retry}</span>
            </button>
          </div>
        </main>
      </body>
    </html>
  );
};

export default GlobalError;
