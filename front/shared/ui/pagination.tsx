import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type * as React from 'react';
import { Link } from '@/shared/i18n/navigation';
import { buttonVariants } from './button';
import { cn } from './cn';

type Href = { pathname: string; query: Record<string, string> };

/**
 * Previous and next page links; the current position is spoken as "page X of Y". At either end
 * the missing link keeps its place as plain text hidden from assistive technologies.
 */
export const Pagination = ({
  page,
  pageCount,
  hrefOf,
}: {
  page: number;
  pageCount: number;
  hrefOf: (page: number) => Href;
}): React.JSX.Element | null => {
  const t = useTranslations('Pagination');
  if (pageCount <= 1) {
    return null;
  }
  const link = cn(buttonVariants({ variant: 'outline', size: 'sm' }));
  // Muted, not faded: text that is shown keeps a 4.5:1 contrast even when it does nothing.
  const disabled = cn(link, 'text-muted-foreground pointer-events-none');
  return (
    <nav aria-label={t('label')} className="flex items-center justify-between gap-2">
      {page > 1 ? (
        <Link href={hrefOf(page - 1)} className={link} rel="prev">
          <ChevronLeft aria-hidden="true" />
          {t('previous')}
        </Link>
      ) : (
        <span aria-hidden="true" className={disabled}>
          <ChevronLeft aria-hidden="true" />
          {t('previous')}
        </span>
      )}
      <p className="text-muted-foreground text-sm">{t('position', { page, pageCount })}</p>
      {page < pageCount ? (
        <Link href={hrefOf(page + 1)} className={link} rel="next">
          {t('next')}
          <ChevronRight aria-hidden="true" />
        </Link>
      ) : (
        <span aria-hidden="true" className={disabled}>
          {t('next')}
          <ChevronRight aria-hidden="true" />
        </span>
      )}
    </nav>
  );
};
