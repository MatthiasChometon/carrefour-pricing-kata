import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { addDays, toParisDay } from '@/shared/format/paris-time';
import type { RuleUplift } from '../report.type';
import { useReportFormat } from '../format/use-report-format';

/** The last Paris day of an API period, whose `to` is the first instant after it. */
const lastDay = (to: string): string => addDays(toParisDay(new Date(to)), -1);

type Direction = 'up' | 'down' | 'flat' | 'unknown';

const directionOf = (rate: number | null): Direction => {
  if (rate === null) {
    return 'unknown';
  }
  if (rate === 0) {
    return 'flat';
  }
  return rate > 0 ? 'up' : 'down';
};

const ICONS = {
  up: ArrowUpRight,
  down: ArrowDownRight,
  flat: ArrowRight,
  unknown: ArrowRight,
} as const;

/**
 * Revenue of the targeted products over the period against the reference period before it. The
 * direction is said in words and drawn by an arrow, not shown by a colour.
 */
export const RuleUpliftSummary = ({ uplift }: { uplift: RuleUplift }): React.JSX.Element => {
  const t = useTranslations('Reports.uplift');
  const format = useReportFormat();
  const period = (from: string, to: string): string =>
    t('period', { from: format.day(toParisDay(new Date(from))), to: format.day(lastDay(to)) });
  const rate = uplift.upliftRate;
  const direction = directionOf(rate);
  const Icon = ICONS[direction];
  const meaning: Record<Direction, string> = {
    up: t('up'),
    down: t('down'),
    flat: t('flat'),
    unknown: t('noReferenceHint'),
  };
  return (
    <dl className="grid gap-4 sm:grid-cols-3">
      <div className="grid gap-1 rounded-md border p-3">
        <dt className="text-muted-foreground text-sm">{t('periodRevenue')}</dt>
        <dd className="text-lg font-semibold tabular-nums">
          {format.euros(uplift.periodRevenueCents)}
        </dd>
        <dd className="text-muted-foreground text-xs">
          {period(uplift.period.from, uplift.period.to)}
        </dd>
      </div>
      <div className="grid gap-1 rounded-md border p-3">
        <dt className="text-muted-foreground text-sm">{t('referenceRevenue')}</dt>
        <dd className="text-lg font-semibold tabular-nums">
          {format.euros(uplift.referenceRevenueCents)}
        </dd>
        <dd className="text-muted-foreground text-xs">
          {period(uplift.reference.from, uplift.reference.to)}
        </dd>
      </div>
      <div className="grid gap-1 rounded-md border p-3">
        <dt className="text-muted-foreground text-sm">{t('rate')}</dt>
        <dd className="flex items-center gap-1 text-lg font-semibold tabular-nums">
          <Icon aria-hidden="true" className="size-5" />
          {rate === null ? t('noReference') : format.signedRate(rate)}
        </dd>
        <dd className="text-muted-foreground text-xs">{meaning[direction]}</dd>
      </div>
    </dl>
  );
};
