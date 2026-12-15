import { cn } from '@/utils/format';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-2xl bg-muted/75 dark:bg-muted/50', className)}
      {...props}
    />
  );
}

export { Skeleton };
