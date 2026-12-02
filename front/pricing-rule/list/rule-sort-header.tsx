import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Link } from '@/shared/i18n/navigation';
import { TableHead } from '@/shared/ui/table';
import { ruleListQuery, sortedBy, type RuleListParams, type RuleSort } from './rule-list-params';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

/**
 * A column header that sorts the list by itself: a link to the same list sorted by this column,
 * or in the other order when it already is. `aria-sort` tells which column sorts the list.
 */
export const RuleSortHeader = ({
  params,
  sort,
  children,
}: {
  params: RuleListParams;
  sort: RuleSort;
  children: string;
}): React.JSX.Element => {
  const current = params.sort === sort;
  const Icon = current ? (params.order === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <TableHead aria-sort={current ? ARIA_SORT[params.order] : 'none'}>
      <Link
        href={{ pathname: '/rules', query: ruleListQuery(sortedBy(params, sort)) }}
        className="hover:text-foreground focus-visible:ring-ring/50 inline-flex items-center gap-1 rounded-sm outline-none focus-visible:ring-[3px]"
      >
        {children}
        <Icon aria-hidden="true" className={current ? 'size-4' : 'text-muted-foreground size-4'} />
      </Link>
    </TableHead>
  );
};
