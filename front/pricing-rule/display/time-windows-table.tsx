import { useFormatter, useTranslations } from 'next-intl';
import { dateOfIsoWeekday, WEEKDAY_FORMAT } from '@/shared/format/weekday';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import type { TimeWindow } from '../data/pricing-rule.type';

/** The weekly time windows of a rule, Monday first, or "at any time" when it has none. */
export const TimeWindowsTable = ({
  windows,
}: {
  windows: readonly TimeWindow[];
}): React.JSX.Element => {
  const t = useTranslations('Rules.detail');
  const format = useFormatter();
  if (windows.length === 0) {
    return <p className="text-sm">{t('anyTime')}</p>;
  }
  const sorted = [...windows].sort(
    (a, b) => a.isoWeekday - b.isoWeekday || a.startsAt.localeCompare(b.startsAt),
  );
  return (
    <Table>
      <TableCaption className="sr-only">{t('windows')}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{t('weekday')}</TableHead>
          <TableHead>{t('from')}</TableHead>
          <TableHead>{t('until')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((window) => (
          <TableRow key={`${String(window.isoWeekday)}-${window.startsAt}`}>
            <TableCell className="capitalize">
              {format.dateTime(dateOfIsoWeekday(window.isoWeekday), WEEKDAY_FORMAT)}
            </TableCell>
            <TableCell className="tabular-nums">{window.startsAt}</TableCell>
            <TableCell className="tabular-nums">{window.endsAt}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
