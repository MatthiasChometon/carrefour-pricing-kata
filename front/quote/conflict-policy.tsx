import { useTranslations } from 'next-intl';

/** The conflict resolution of ADR 0013, in plain words, folded under the result. */
export const ConflictPolicy = (): React.JSX.Element => {
  const t = useTranslations('Simulator.policy');
  return (
    <details className="rounded-lg border p-4 text-sm">
      <summary className="cursor-pointer font-medium">{t('title')}</summary>
      <ol className="mt-3 grid list-decimal gap-2 ps-5">
        <li>{t('candidates')}</li>
        <li>{t('outcomes')}</li>
        <li>{t('priority')}</li>
        <li>{t('tie')}</li>
        <li>{t('rounding')}</li>
      </ol>
    </details>
  );
};
