import { getTranslations } from 'next-intl/server';
import { Link } from '@/shared/i18n/navigation';
import { Button } from '@/shared/ui/button';
import { PageMain } from '@/shared/ui/page/page-main';

const NotFound = async (): Promise<React.JSX.Element> => {
  const t = await getTranslations('Errors');
  return (
    <PageMain width="narrow" className="grid gap-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">{t('notFoundTitle')}</h1>
      <p className="text-muted-foreground">{t('notFoundDescription')}</p>
      <div>
        <Button asChild>
          <Link href="/">{t('backHome')}</Link>
        </Button>
      </div>
    </PageMain>
  );
};

export default NotFound;
