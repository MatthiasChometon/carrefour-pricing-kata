import type * as React from 'react';

/** Nothing to show yet: says so, and offers the next step when there is one. */
export const EmptyState = ({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}): React.JSX.Element => (
  <div
    role="status"
    className="grid justify-items-center gap-2 rounded-lg border border-dashed px-4 py-10 text-center"
  >
    <p className="font-medium">{title}</p>
    <p className="text-muted-foreground max-w-prose text-sm">{description}</p>
    {children}
  </div>
);
