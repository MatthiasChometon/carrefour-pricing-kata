import { useFormatter, useTranslations } from 'next-intl';
import { useSegmentName } from '@/shared/catalog/use-segment-name';
import type { CustomerSegment } from '@/shared/catalog/catalog.type';
import { centsToEuros, EUROS_FORMAT } from '@/shared/format/money';
import { ConflictPolicy } from './conflict-policy';
import type { Quote } from '../quote.type';
import { QuoteLineCard } from './quote-line-card';

/** The priced basket: its totals first, then every line, then how conflicts are resolved. */
export const QuoteResult = ({
  quote,
  segments,
  headingRef,
}: {
  quote: Quote;
  segments: readonly CustomerSegment[];
  headingRef: React.Ref<HTMLHeadingElement>;
}): React.JSX.Element => {
  const t = useTranslations('Simulator.result');
  const format = useFormatter();
  const segmentName = useSegmentName(segments);
  const money = (cents: number): string => format.number(centsToEuros(cents), EUROS_FORMAT);
  const totals: [string, string][] = [
    [t('base'), money(quote.baseTotalCents)],
    [t('discount'), quote.discountCents === 0 ? money(0) : `− ${money(quote.discountCents)}`],
    [t('total'), money(quote.totalCents)],
  ];
  return (
    <section aria-labelledby="quote-result-title" className="grid gap-4">
      <div className="grid gap-1">
        <h2
          id="quote-result-title"
          ref={headingRef}
          tabIndex={-1}
          className="text-lg font-semibold outline-none"
        >
          {t('title')}
        </h2>
        <p className="text-muted-foreground text-sm">
          {t('pricedFor', {
            segment: segmentName(quote.segmentCode),
            at: format.dateTime(new Date(quote.at), { dateStyle: 'full', timeStyle: 'short' }),
          })}
        </p>
      </div>
      <dl className="bg-muted/40 grid grid-cols-3 gap-2 rounded-lg border p-4">
        {totals.map(([term, value]) => (
          <div key={term} className="grid gap-0.5">
            <dt className="text-muted-foreground text-xs">{term}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-3">
        {quote.lines.map((line) => (
          <QuoteLineCard key={line.productId} line={line} />
        ))}
      </div>
      <ConflictPolicy />
    </section>
  );
};
