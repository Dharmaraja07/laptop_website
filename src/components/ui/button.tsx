import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/utils/format';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold tracking-tight transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-subtle hover:bg-primary-hover hover:shadow-glow',
        secondary:
          'bg-gradient-to-r from-[#397BFF] to-[#2563EB] text-white shadow-subtle ring-1 ring-[#00D4FF]/25 hover:from-[#4C89FF] hover:to-[#397BFF] hover:shadow-glow',
        neutral:
          'border border-border bg-surface-secondary text-foreground shadow-subtle hover:bg-surface-hover hover:border-border-strong dark:border-white/[0.08] dark:bg-[#101624]',
        accent:
          'bg-[#00D4FF] text-[#080B12] font-bold shadow-subtle hover:bg-[#33DDFF] hover:shadow-cyan-glow',
        destructive:
          'bg-destructive text-destructive-foreground shadow-subtle hover:bg-destructive/90',
        outline:
          'border border-border-strong bg-transparent text-foreground shadow-subtle hover:bg-surface-hover hover:border-[#00D4FF]/50 dark:border-[#397BFF]/30 dark:bg-[#0D1322]/60 dark:hover:bg-[#397BFF]/10 dark:hover:border-[#00D4FF]/60',
        ghost: 'text-foreground hover:bg-surface-hover dark:hover:bg-white/[0.06]',
        link: 'text-primary underline-offset-4 hover:underline active:scale-100',
      },
      size: {
        default: 'h-10 px-4 py-2 text-sm',
        sm: 'h-9 rounded-lg px-3 text-xs',
        lg: 'h-11 rounded-xl px-6 text-sm',
        icon: 'h-10 w-10 rounded-xl',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
