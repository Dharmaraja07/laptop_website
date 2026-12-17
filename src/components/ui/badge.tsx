import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/utils/format';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight transition-colors duration-150',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground shadow-subtle',
        secondary: 'border-primary/25 bg-primary/12 text-primary dark:border-[#397BFF]/35 dark:bg-[#397BFF]/15 dark:text-[#78A9FF]',
        accent: 'border-accent/25 bg-accent/12 text-accent dark:border-[#00D4FF]/30 dark:bg-[#00D4FF]/12 dark:text-[#00D4FF]',
        info: 'border-info/25 bg-info/12 text-info dark:border-[#00D4FF]/30 dark:bg-[#00D4FF]/12 dark:text-[#00D4FF]',
        violet: 'border-violet/25 bg-violet/10 text-violet',
        success: 'border-success/25 bg-success/12 text-success',
        warning: 'border-warning/30 bg-warning/15 text-warning',
        destructive: 'border-destructive/25 bg-destructive/12 text-destructive',
        outline: 'border-border-strong bg-surface-secondary/70 text-foreground dark:border-white/[0.12] dark:bg-white/[0.04]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
