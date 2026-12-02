import { getFormatter, getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { getSession } from '@/shared/session/session';
import { RoleBadge } from '@/shell/role-badge';
import { SectionLinks } from '@/shell/navigation/section-links';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

/** Who is signed in, read from the session cookies on the server. */
const HomePage = async ({ params }: PageProps<'/[locale]'>): Promise<React.JSX.Element> => {
  const session = await getSession();
  if (session === undefined) {
    redirect(`/${(await params).locale}/session-expired`);
  }
  const t = await getTranslations('Home');
  const format = await getFormatter();

  return (
    <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl">{t('title')}</h1>
          </CardTitle>
          <CardDescription>{t('signedInAs', { email: session.email })}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm">
          <dl className="flex items-center gap-2">
            <dt>{t('role')}</dt>
            <dd>
              <RoleBadge role={session.role} />
            </dd>
          </dl>
          <p>
            {t('sessionEnds', { time: format.dateTime(session.expiresAt, { timeStyle: 'short' }) })}
          </p>
          <SectionLinks role={session.role} />
        </CardContent>
      </Card>
    </main>
  );
};

export default HomePage;
