import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '@/shared/i18n/navigation';
import { useKindName } from '@/shared/pricing-vocabulary/use-kind-name';
import { centsToEuros, EUROS_FORMAT } from '@/shared/format/money';
import { LineExplanationText } from './line-explanation-text';
import type { QuoteLine } from '../quote.type';

/** One priced line: its amounts, the rules applied in order with what each took, and why. */
export const QuoteLineCard = ({ line }: { line: QuoteLine }): React.JSX.Element => {
  const t = useTranslations('Simulator.result');
  const format = useFormatter();
  const kindName = useKindName();
  const money = (cents: number): string => format.number(centsToEuros(cents), EUROS_FORMAT);
  const amounts: [string, string][] = [
    [t('base'), money(line.baseTotalCents)],
    [t('discount'), line.discountCents === 0 ? money(0) : `− ${money(line.discountCents)}`],
    [t('total'), money(line.totalCents)],
  ];
  return (
    <article className="grid gap-3 rounded-lg border p-4">
      <header className="grid gap-0.5">
        <h3 className="font-medium break-words">{line.label}</h3>
        <p className="text-muted-foreground text-sm tabular-nums">
          {t('quantityTimesPrice', { quantity: line.quantity, price: money(line.unitPriceCents) })}
        </p>
      </header>
      <dl className="grid grid-cols-3 gap-2 text-sm">
        {amounts.map(([term, value]) => (
          <div key={term} className="grid gap-0.5">
            <dt className="text-muted-foreground text-xs">{term}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {line.appliedRules.length > 0 && (
        <div className="grid gap-1">
          <h4 className="text-sm font-medium">{t('appliedRules')}</h4>
          <ol className="grid list-decimal gap-1 ps-5 text-sm">
            {line.appliedRules.map((rule) => (
              <li key={rule.id}>
                <Link href={`/rules/${String(rule.id)}`} className="underline underline-offset-4">
                  {rule.name}
                </Link>{' '}
                <span className="text-muted-foreground">
                  ({kindName[rule.kind]}) − {money(rule.discountCents)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
      <LineExplanationText line={line} />
    </article>
  );
};
