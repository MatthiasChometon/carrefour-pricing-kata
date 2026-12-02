'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { centsToEuros, EUROS_FORMAT } from '@/shared/format/money';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import type { Product } from './catalog.type';
import { searchProductsAction } from './search-products.action';

const DEBOUNCE_MS = 250;

type Search =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'done'; products: Product[] }
  | { status: 'failed' };

/**
 * Searches the catalogue as the person types (debounced; an older answer never overwrites a newer
 * one) and lists the matches as buttons. The count of matches is announced politely. Choosing a
 * match empties the list, so focus goes back to the search field rather than to the page body.
 */
export const ProductPicker = ({
  onChoose,
  describedBy,
  invalid = false,
}: {
  onChoose: (product: Product) => void;
  describedBy?: string | undefined;
  invalid?: boolean;
}): React.JSX.Element => {
  const t = useTranslations('ProductPicker');
  const format = useFormatter();
  const id = useId();
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState<Search>({ status: 'idle' });
  const latest = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const input = useRef<HTMLInputElement>(null);

  useEffect(
    () => (): void => {
      clearTimeout(timer.current);
    },
    [],
  );

  const searchFor = (value: string): void => {
    setTerm(value);
    clearTimeout(timer.current);
    const request = ++latest.current;
    if (value.trim() === '') {
      setSearch({ status: 'idle' });
      return;
    }
    setSearch({ status: 'searching' });
    const settle = (next: Search): void => {
      if (request === latest.current) {
        setSearch(next);
      }
    };
    timer.current = setTimeout(() => {
      searchProductsAction(value).then(
        (outcome) => {
          settle(
            outcome.ok ? { status: 'done', products: outcome.products } : { status: 'failed' },
          );
        },
        () => {
          settle({ status: 'failed' });
        },
      );
    }, DEBOUNCE_MS);
  };

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{t('search')}</Label>
      <Input
        ref={input}
        id={id}
        type="search"
        autoComplete="off"
        value={term}
        aria-invalid={invalid}
        aria-describedby={[`${id}-hint`, describedBy ?? ''].join(' ').trim()}
        onChange={(event) => {
          searchFor(event.target.value);
        }}
      />
      <p id={`${id}-hint`} className="text-muted-foreground text-xs">
        {t('searchHint')}
      </p>
      <p role="status" className="text-muted-foreground min-h-5 text-sm">
        {search.status === 'searching' && t('searching')}
        {search.status === 'failed' && t('failed')}
        {search.status === 'done' && t('results', { count: search.products.length })}
      </p>
      {search.status === 'done' && search.products.length > 0 && (
        <ul className="grid max-h-64 gap-1 overflow-y-auto rounded-md border p-1">
          {search.products.map((product) => (
            <li key={product.id}>
              <Button
                type="button"
                variant="ghost"
                className="h-auto w-full justify-between gap-3 py-2 text-left whitespace-normal"
                aria-label={t('chooseProduct', { label: product.label })}
                onClick={() => {
                  onChoose(product);
                  searchFor('');
                  input.current?.focus();
                }}
              >
                <span>{product.label}</span>
                <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                  {format.number(centsToEuros(product.basePriceCents), EUROS_FORMAT)} ·{' '}
                  {product.ean}
                </span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
