import type * as React from 'react';
import { cn } from '@/shared/ui/cn';

/** A styled native checkbox: posted with its form as `on` when ticked. */
const Checkbox = ({ className, ...props }: React.ComponentProps<'input'>): React.JSX.Element => (
  <input
    type="checkbox"
    data-slot="checkbox"
    className={cn(
      'size-4 shrink-0 rounded-[4px] border border-input accent-primary shadow-xs outline-none disabled:cursor-not-allowed disabled:opacity-50',
      'focus-visible:ring-[3px] focus-visible:ring-ring/50',
      className,
    )}
    {...props}
  />
);

export { Checkbox };
