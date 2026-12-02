'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/shared/i18n/navigation';
import { routing } from '@/shared/i18n/routing';

/** The same page in the other language; the current one is marked for assistive tech. */
export const LocaleSwitch = (): React.JSX.Element => {
  const t = useTranslations('Shell.locale');
  const current = useLocale();
  const pathname = usePathname();
  const labels = { en: t('en'), fr: t('fr') };
  return (
    <nav aria-label={t('label')}>
      <ul className="flex gap-2 text-sm">
        {routing.locales.map((locale) => (
          <li key={locale}>
            <Link
              href={pathname}
              locale={locale}
              lang={locale}
              aria-current={locale === current ? 'true' : undefined}
              className="rounded-sm px-1 underline-offset-4 hover:underline aria-[current]:font-semibold"
            >
              {labels[locale]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};
