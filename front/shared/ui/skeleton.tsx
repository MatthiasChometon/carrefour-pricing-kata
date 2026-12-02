import { cn } from '@/shared/ui/cn';

const Skeleton = ({ className, ...props }: React.ComponentProps<'div'>): React.JSX.Element => {
  return (
    <div
      data-slot="skeleton"
      className={cn('animate-pulse rounded-md bg-accent', className)}
      {...props}
    />
  );
};

export { Skeleton };
