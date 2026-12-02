import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { safeNextPath } from '@/auth/safe-next-path';
import { signIn } from '@/auth/sign-in/request/sign-in.action';
import { SignInForm } from '@/auth/sign-in/sign-in-form';
import { publicEnv } from '@/shared/env/public-env/public-env';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { PageMain } from '@/shared/ui/page/page-main';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('SignIn');
  return { title: t('title') };
};

const firstValue = (value: string | string[] | undefined): string =>
  (Array.isArray(value) ? value[0] : value) ?? '';

const SignInPage = async ({
  searchParams,
}: PageProps<'/[locale]/sign-in'>): Promise<React.JSX.Element> => {
  const t = await getTranslations('SignIn');
  const locale = await getLocale();
  const query = await searchParams;
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <PageMain className="grid min-h-dvh place-items-center p-4 outline-none">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>{t('title')}</h1>
          </CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {firstValue(query.expired) === '1' && (
            <p role="status" className="bg-muted rounded-md p-3 text-sm">
              {t('sessionExpired')}
            </p>
          )}
          <SignInForm
            action={signIn}
            nextPath={safeNextPath(firstValue(query.next), `/${locale}`)}
            captchaSiteKey={publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
            {...(nonce === undefined ? {} : { nonce })}
          />
        </CardContent>
      </Card>
    </PageMain>
  );
};

export default SignInPage;
