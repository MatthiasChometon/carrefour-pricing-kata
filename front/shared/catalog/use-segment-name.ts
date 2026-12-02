import { useTranslations } from 'next-intl';
import type { CustomerSegment } from './catalog.type';

/**
 * The name of a customer segment in the page language. The three reference segments inserted by
 * migration 0001 have translations; any segment added later shows the API label, else its code.
 */
export const useSegmentName = (
  segments: readonly CustomerSegment[],
): ((code: string) => string) => {
  const t = useTranslations('Segments');
  const translated: Record<string, string> = {
    standard: t('standard'),
    loyalty: t('loyalty'),
    pass: t('pass'),
  };
  return (code) =>
    translated[code] ?? segments.find((segment) => segment.code === code)?.label ?? code;
};
