import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { ThemeProvider } from 'next-themes';
import { headers } from 'next/headers';
import { pickClientMessages } from '@/shared/i18n/messages/client-messages';
import { SkipLink } from '@/shell/skip-link';
import { Toaster } from '@/shared/ui/sonner';
import '../globals.css';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('Metadata');
  return { title: t('title'), description: t('description') };
};

/** Root layout: language, theme (class on <html>, set before paint) and the toast outlet. */
const LocaleLayout = async ({ children }: LayoutProps<'/[locale]'>): Promise<React.JSX.Element> => {
  // An unknown locale ends in notFound() inside i18n/request.ts.
  const locale = await getLocale();
  // Client components only read a few namespaces: the rest of the catalogue is not serialised.
  const messages = pickClientMessages(await getMessages());
  // Set by proxy.ts: lets the theme's inline script pass the Content-Security-Policy.
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="min-h-dvh">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          {...(nonce === undefined ? {} : { nonce })}
        >
          <NextIntlClientProvider messages={messages}>
            <SkipLink />
            {children}
            <Toaster />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
};

export default LocaleLayout;
