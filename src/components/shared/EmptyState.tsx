import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: EmptyStateProps) {
  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-border/80 bg-card/70 px-6 py-14 text-center shadow-subtle">
      <div className="pointer-events-none absolute inset-0 bg-dot-matrix opacity-25" />
      <div className="relative z-10 flex flex-col items-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border/80 bg-muted/60 text-muted-foreground shadow-subtle">
          {icon ?? <Inbox className="h-6 w-6" />}
        </div>
        <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">{description}</p>
        {actionLabel && onAction && (
          <Button type="button" variant="outline" size="sm" onClick={onAction} className="mt-5">
            {actionLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
