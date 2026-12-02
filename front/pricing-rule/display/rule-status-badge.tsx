import { CircleCheck, CircleDashed, Archive } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/shared/ui/badge';
import type { PricingRuleStatus } from '../pricing-rule.type';

const ICONS = { draft: CircleDashed, active: CircleCheck, archived: Archive } as const;

const VARIANTS = { draft: 'outline', active: 'default', archived: 'secondary' } as const;

/** The lifecycle status as a word and an icon, never as a colour alone. */
export const RuleStatusBadge = ({ status }: { status: PricingRuleStatus }): React.JSX.Element => {
  const t = useTranslations('Rules.status');
  const labels: Record<PricingRuleStatus, string> = {
    draft: t('draft'),
    active: t('active'),
    archived: t('archived'),
  };
  const Icon = ICONS[status];
  return (
    <Badge variant={VARIANTS[status]}>
      <Icon aria-hidden="true" />
      {labels[status]}
    </Badge>
  );
};
