import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Link } from '@/shared/i18n/navigation';
import { TableHead } from '@/shared/ui/table';
import { reportQuery, reportSortedBy, type ReportParams } from '../filters/report-params';
import type { ReportMetric } from '../report.type';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

/** A numeric column header that sorts the effectiveness table by itself, through the URL. */
export const ReportSortHeader = ({
  params,
  sort,
  children,
}: {
  params: ReportParams;
  sort: ReportMetric;
  children: string;
}): React.JSX.Element => {
  const current = params.sort === sort;
  const Icon = current ? (params.order === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <TableHead aria-sort={current ? ARIA_SORT[params.order] : 'none'} className="text-right">
      <Link
        href={{ pathname: '/reports', query: reportQuery(reportSortedBy(params, sort)) }}
        className="hover:text-foreground focus-visible:ring-ring/50 inline-flex items-center gap-1 rounded-sm outline-none focus-visible:ring-[3px]"
      >
        {children}
        <Icon aria-hidden="true" className={current ? 'size-4' : 'text-muted-foreground size-4'} />
      </Link>
    </TableHead>
  );
};
