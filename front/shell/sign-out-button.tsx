import { LogOut } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { signOut } from '@/auth/sign-out/sign-out.action';
import { Button } from '@/shared/ui/button';

/** A form, so signing out works before hydration and without JavaScript. */
export const SignOutButton = async (): Promise<React.JSX.Element> => {
  const t = await getTranslations('Shell');
  const locale = await getLocale();
  return (
    <form action={signOut.bind(null, locale)}>
      <Button type="submit" variant="outline" size="sm">
        <LogOut aria-hidden /> {t('signOut')}
      </Button>
    </form>
  );
};
