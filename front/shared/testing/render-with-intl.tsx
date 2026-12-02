import { render, type RenderResult } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type * as React from 'react';
import { messages } from '@/shared/i18n/messages/messages';
import type { Locale } from '@/shared/i18n/routing';

/** Renders a component with the app messages and the Paris time zone, as the pages do. */
export const renderWithIntl = (ui: React.ReactNode, locale: Locale = 'en'): RenderResult =>
  render(
    <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Europe/Paris">
      {ui}
    </NextIntlClientProvider>,
  );
