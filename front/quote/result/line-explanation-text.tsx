import { useFormatter, useTranslations } from 'next-intl';
import { centsToEuros, EUROS_FORMAT } from '@/shared/format/money';
import { explainLine } from './explain-line';
import type { QuoteLine } from '../quote.type';

/** Why this line costs what it costs, in one or two plain sentences. */
export const LineExplanationText = ({ line }: { line: QuoteLine }): React.JSX.Element => {
  const t = useTranslations('Simulator.explanation');
  const format = useFormatter();
  const explanation = explainLine(line);
  const money = (cents: number): string => format.number(centsToEuros(cents), EUROS_FORMAT);
  if (explanation.kind === 'noRule') {
    return <p className="text-muted-foreground text-sm">{t('noRule')}</p>;
  }
  return (
    <p className="text-muted-foreground text-sm">
      {explanation.kind === 'single'
        ? t('single', {
            name: explanation.rule.name,
            amount: money(explanation.rule.discountCents),
          })
        : t('chain', { count: explanation.rules.length, amount: money(line.discountCents) })}
      {explanation.free && ` ${t('free')}`}
    </p>
  );
};
