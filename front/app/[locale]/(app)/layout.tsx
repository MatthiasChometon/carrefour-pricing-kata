import { getLocale } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { getSession } from '@/shared/session/session';
import { SignOutButton } from '@/auth/sign-out/sign-out-button';
import { AppHeader } from '@/shell/app-header';

/** Shell of the signed-in pages. proxy.ts already gates them; this guards the render too. */
const SignedInLayout = async ({
  children,
}: LayoutProps<'/[locale]'>): Promise<React.JSX.Element> => {
  const session = await getSession();
  if (session === undefined) {
    redirect(`/${await getLocale()}/session-expired`);
  }
  return (
    <>
      <AppHeader role={session.role} signOut={<SignOutButton />} />
      {children}
    </>
  );
};

export default SignedInLayout;
