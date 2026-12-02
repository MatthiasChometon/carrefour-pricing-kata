import { getTranslations } from 'next-intl/server';

const HomePage = async (): Promise<React.JSX.Element> => {
  const t = await getTranslations('Home');
  return (
    <main id="main" className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
    </main>
  );
};

export default HomePage;
