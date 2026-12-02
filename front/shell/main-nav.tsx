import { getTranslations } from 'next-intl/server';

/**
 * The three sections of the back-office. They are not links yet: each one arrives with its lot,
 * so they read as "coming soon" instead of leading to an empty page.
 */
export const MainNav = async (): Promise<React.JSX.Element> => {
  const t = await getTranslations('Shell');
  const sections = [t('nav.rules'), t('nav.simulator'), t('nav.reports')];
  return (
    <nav aria-label={t('mainNavigation')}>
      <ul className="flex flex-wrap items-center gap-4 text-sm">
        {sections.map((section) => (
          <li key={section} className="text-muted-foreground">
            {section} <span className="text-xs">({t('nav.comingSoon')})</span>
          </li>
        ))}
      </ul>
    </nav>
  );
};
