'use client';

import { Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/shared/ui/button';

/** The theme menu's trigger; also its placeholder while the menu's code loads. */
export const ThemeToggleButton = (
  props: React.ComponentProps<typeof Button>,
): React.JSX.Element => {
  const t = useTranslations('Shell.theme');
  return (
    <Button variant="ghost" size="icon" aria-label={t('toggle')} {...props}>
      <Sun className="size-4 dark:hidden" aria-hidden />
      <Moon className="hidden size-4 dark:block" aria-hidden />
    </Button>
  );
};
