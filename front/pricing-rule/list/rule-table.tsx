import { useFormatter, useTranslations } from 'next-intl';
import { useSegmentName } from '@/shared/catalog/use-segment-name';
import { Link } from '@/shared/i18n/navigation';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import type { RuleCatalog } from '../display/rule-catalog.type';
import { RuleDiscountText } from '../display/rule-discount-text';
import { RuleStatusBadge } from '@/shared/pricing-vocabulary/rule-status-badge';
import { RuleTargetText } from '../display/rule-target-text';
import { RuleValidityText } from '../display/rule-validity-text';
import type { PricingRule } from '../data/pricing-rule.type';
import type { RuleListParams, RuleSort } from './rule-list-params';
import { RuleSortHeader } from './rule-sort-header';

/** One row per rule; the name leads to its detail, the sortable headers re-sort through the URL. */
export const RuleTable = ({
  rules,
  params,
  catalog,
}: {
  rules: readonly PricingRule[];
  params: RuleListParams;
  catalog: RuleCatalog;
}): React.JSX.Element => {
  const t = useTranslations('Rules.columns');
  const tSegment = useTranslations('Segments');
  const format = useFormatter();
  const segmentName = useSegmentName(catalog.segments);
  const sortNames: Record<RuleSort, string> = {
    name: t('name'),
    priority: t('priority'),
    validFrom: t('validFrom'),
    updatedAt: t('updatedAt'),
  };
  return (
    <Table>
      <TableCaption className="sr-only">
        {t('caption', {
          column: sortNames[params.sort],
          order: params.order === 'asc' ? t('ascending') : t('descending'),
        })}
      </TableCaption>
      <TableHeader>
        <TableRow>
          <RuleSortHeader params={params} sort="name">
            {t('name')}
          </RuleSortHeader>
          <TableHead>{t('status')}</TableHead>
          <TableHead>{t('discount')}</TableHead>
          <TableHead>{t('target')}</TableHead>
          <TableHead>{t('segment')}</TableHead>
          <RuleSortHeader params={params} sort="validFrom">
            {t('validity')}
          </RuleSortHeader>
          <RuleSortHeader params={params} sort="priority">
            {t('priority')}
          </RuleSortHeader>
          <RuleSortHeader params={params} sort="updatedAt">
            {t('updatedAt')}
          </RuleSortHeader>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rules.map((rule) => (
          <TableRow key={rule.id}>
            <TableCell className="font-medium">
              <Link
                href={`/rules/${String(rule.id)}`}
                className="underline-offset-4 hover:underline"
              >
                {rule.name}
              </Link>
            </TableCell>
            <TableCell>
              <RuleStatusBadge status={rule.status} />
            </TableCell>
            <TableCell>
              <RuleDiscountText rule={rule} />
            </TableCell>
            <TableCell>
              <RuleTargetText
                rule={rule}
                productLabels={catalog.productLabels}
                categories={catalog.categories}
              />
            </TableCell>
            <TableCell>
              {rule.segmentCode === null ? tSegment('all') : segmentName(rule.segmentCode)}
            </TableCell>
            <TableCell>
              <RuleValidityText rule={rule} />
            </TableCell>
            <TableCell className="text-right tabular-nums">{rule.priority}</TableCell>
            <TableCell>
              {format.dateTime(new Date(rule.updatedAt), {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
