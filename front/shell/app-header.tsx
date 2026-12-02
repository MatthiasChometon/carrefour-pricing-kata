import { getTranslations } from 'next-intl/server';
import type { Role } from '@/shared/session/role';
import { Link } from '@/shared/i18n/navigation';
import { LocaleSwitch } from './locale-switch';
import { MainNav } from './navigation/main-nav';
import { RoleBadge } from './role-badge';
import { ThemeToggle } from './theme/theme-toggle';

/**
 * Banner of every signed-in page: product, sections, who is signed in, preferences, sign-out. The
 * sign-out control belongs to `auth`, so the layout hands it in: a feature never imports another.
 */
export const AppHeader = async ({
  role,
  signOut,
}: {
  role: Role;
  signOut: React.ReactNode;
}): Promise<React.JSX.Element> => {
  const t = await getTranslations('Shell');
  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          {t('appName')}
        </Link>
        <MainNav role={role} />
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <RoleBadge role={role} />
          <LocaleSwitch />
          <ThemeToggle />
          {signOut}
        </div>
      </div>
    </header>
  );
};
