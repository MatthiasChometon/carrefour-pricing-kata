import { useTranslations } from 'next-intl';
import type { CustomerSegment } from './catalog.type';

/**
 * The name of a customer segment in the page language: the three seeded segments are translated,
 * any segment added later shows the API label.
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
