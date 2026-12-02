import { getTranslations } from 'next-intl/server';
import type { Role } from '@/shared/session/role';

/** The signed-in user's role, as the API's token states it. */
export const RoleBadge = async ({ role }: { role: Role }): Promise<React.JSX.Element> => {
  const t = await getTranslations('Shell.role');
  const labels: Record<Role, string> = {
    pricing_manager: t('pricing_manager'),
    data_analyst: t('data_analyst'),
  };
  return (
    <span className="bg-secondary text-secondary-foreground rounded-full px-3 py-1 text-xs font-medium">
      {labels[role]}
    </span>
  );
};
