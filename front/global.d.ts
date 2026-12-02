import type { Messages } from '@/shared/i18n/messages/messages';
import type { Locale } from '@/shared/i18n/routing';

declare module 'next-intl' {
  // Module augmentation only works on an interface.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface AppConfig {
    Locale: Locale;
    Messages: Messages;
  }
}
