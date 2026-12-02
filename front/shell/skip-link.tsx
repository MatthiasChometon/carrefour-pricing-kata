import { getTranslations } from 'next-intl/server';

/** First focusable element of every page: jumps over the header to the main landmark. */
export const SkipLink = async (): Promise<React.JSX.Element> => {
  const t = await getTranslations('Shell');
  return (
    <a
      href="#main"
      className="bg-background text-foreground sr-only z-50 rounded-md px-4 py-2 shadow focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      {t('skipToContent')}
    </a>
  );
};
