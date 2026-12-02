import { useTranslations } from 'next-intl';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';
import type { DailyRuleStats } from '../report.type';
import { useReportFormat } from '../format/use-report-format';

/** The chart's figures as a table, for screen readers and for anyone who wants the numbers. */
export const RuleTrendTable = ({
  days,
  caption,
}: {
  days: readonly DailyRuleStats[];
  caption: string;
}): React.JSX.Element => {
  const t = useTranslations('Reports.trend');
  const format = useReportFormat();
  return (
    <details className="group rounded-md border">
      <summary className="focus-visible:ring-ring/50 cursor-pointer rounded-md px-3 py-2 text-sm font-medium outline-none focus-visible:ring-[3px]">
        {t('showTable')}
      </summary>
      <div className="max-h-96 overflow-auto px-3 pb-3">
        <Table>
          <caption className="sr-only">{caption}</caption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{t('day')}</TableHead>
              <TableHead scope="col" className="text-right">
                {t('lines')}
              </TableHead>
              <TableHead scope="col" className="text-right">
                {t('units')}
              </TableHead>
              <TableHead scope="col" className="text-right">
                {t('revenue')}
              </TableHead>
              <TableHead scope="col" className="text-right">
                {t('discount')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {days.map((day) => (
              <TableRow key={day.day}>
                <TableHead scope="row" className="font-normal">
                  {format.day(day.day)}
                </TableHead>
                <TableCell className="text-right tabular-nums">{format.count(day.lines)}</TableCell>
                <TableCell className="text-right tabular-nums">{format.count(day.units)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {format.euros(day.revenueCents)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {format.euros(day.discountCents)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </details>
  );
};
