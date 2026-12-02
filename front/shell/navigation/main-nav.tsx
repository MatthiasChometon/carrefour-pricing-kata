'use client';

import { useTranslations } from 'next-intl';
import type { Role } from '@/shared/session/role';
import { Link, usePathname } from '@/shared/i18n/navigation';
import { cn } from '@/shared/ui/cn';
import { currentSection, navSections, type NavSection } from './nav-sections';

/** The back-office sections the role reaches; the current one is marked for screen readers too. */
export const MainNav = ({ role }: { role: Role }): React.JSX.Element => {
  const t = useTranslations('Shell');
  const pathname = usePathname();
  const items = navSections(role);
  const current = currentSection(items, pathname);
  const labels: Record<NavSection, string> = {
    rules: t('nav.rules'),
    newRule: t('nav.newRule'),
    simulator: t('nav.simulator'),
    reports: t('nav.reports'),
  };
  return (
    <nav aria-label={t('mainNavigation')}>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {items.map((item) => (
          <li key={item.section}>
            <Link
              href={item.href}
              aria-current={item.section === current ? 'page' : undefined}
              className={cn(
                'text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm underline-offset-4 transition-colors hover:underline focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none',
                item.section === current && 'text-foreground font-medium underline',
              )}
            >
              {labels[item.section]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};
