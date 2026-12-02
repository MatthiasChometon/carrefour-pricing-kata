import { getTranslations } from 'next-intl/server';
import type { Role } from '@/shared/session/role';
import { Link } from '@/shared/i18n/navigation';
import { navSections, type NavSection } from './nav-sections';

/** The home page's way in: each section the role reaches, with what it is for. */
export const SectionLinks = async ({ role }: { role: Role }): Promise<React.JSX.Element> => {
  const t = await getTranslations('Home.sections');
  const nav = await getTranslations('Shell.nav');
  const sections: Record<NavSection, { label: string; description: string }> = {
    rules: { label: nav('rules'), description: t('rules') },
    newRule: { label: nav('newRule'), description: t('newRule') },
    simulator: { label: nav('simulator'), description: t('simulator') },
    reports: { label: nav('reports'), description: t('reports') },
  };
  return (
    <section aria-labelledby="sections" className="grid gap-2">
      <h2 id="sections" className="text-base font-semibold">
        {t('title')}
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {navSections(role).map((item) => (
          <li key={item.section} className="grid gap-0.5 rounded-md border p-3">
            <Link href={item.href} className="font-medium underline-offset-4 hover:underline">
              {sections[item.section].label}
            </Link>
            <span className="text-muted-foreground">{sections[item.section].description}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};
