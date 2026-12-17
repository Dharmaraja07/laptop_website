import * as React from 'react';
import { cn } from '@/utils/format';

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        'flex min-h-[104px] w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground shadow-subtle transition-all duration-150 placeholder:text-text-muted hover:border-border-strong focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#101624]/90 dark:hover:border-white/[0.18]',
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = 'Textarea';

export { Textarea };
