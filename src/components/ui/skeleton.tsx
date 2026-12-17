import { cn } from '@/utils/format';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl bg-muted/80 dark:bg-[#151D2D]/80 before:absolute before:inset-0 before:-translate-x-full before:animate-[smarttech-shimmer_2.2s_infinite] before:bg-gradient-to-r before:from-transparent before:via-white/[0.06] before:to-transparent',
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
