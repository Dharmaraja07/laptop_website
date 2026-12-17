import { type ReactNode, useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { cn } from '@/utils/format';

const supportsIntersectionObserver = typeof IntersectionObserver !== 'undefined';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Precision cybernetic corner reticles for robotic HUD panels and product frames.
 */
export function HudBrackets({
  className,
  color = 'cyan',
}: {
  className?: string;
  color?: 'cyan' | 'blue';
}) {
  const stroke = color === 'cyan' ? 'border-[#00D4FF]/65' : 'border-[#397BFF]/65';
  return (
    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 z-20', className)}>
      <span className={cn('absolute left-2 top-2 h-3 w-3 border-l-2 border-t-2 transition-all duration-300 group-hover:h-4 group-hover:w-4', stroke)} />
      <span className={cn('absolute right-2 top-2 h-3 w-3 border-r-2 border-t-2 transition-all duration-300 group-hover:h-4 group-hover:w-4', stroke)} />
      <span className={cn('absolute bottom-2 left-2 h-3 w-3 border-b-2 border-l-2 transition-all duration-300 group-hover:h-4 group-hover:w-4', stroke)} />
      <span className={cn('absolute bottom-2 right-2 h-3 w-3 border-b-2 border-r-2 transition-all duration-300 group-hover:h-4 group-hover:w-4', stroke)} />
    </div>
  );
}

interface MotionRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

export function MotionReveal({ children, className, delay = 0, y = 20 }: MotionRevealProps) {
  if (!supportsIntersectionObserver || prefersReducedMotion()) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: 0.5,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}

export function TiltCard({ children, className, maxTilt = 4 }: TiltCardProps) {
  const [enabled, setEnabled] = useState(false);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 220, damping: 26 });
  const springY = useSpring(pointerY, { stiffness: 220, damping: 26 });
  const rotateX = useTransform(springY, [-0.5, 0.5], [maxTilt, -maxTilt]);
  const rotateY = useTransform(springX, [-0.5, 0.5], [-maxTilt, maxTilt]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    setEnabled(finePointer && !prefersReducedMotion());
  }, []);

  if (!enabled) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      style={{ perspective: 1000 }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
        pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
      }}
      onMouseLeave={() => {
        pointerX.set(0);
        pointerY.set(0);
      }}
      className={className}
    >
      <motion.div style={{ rotateX, rotateY }} className="h-full will-change-transform">
        {children}
      </motion.div>
    </motion.div>
  );
}

interface PageHeaderProps {
  badge?: ReactNode;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  className?: string;
  sectorCode?: string;
}

/**
 * Robotic HUD page header with targeting brackets, cybernetic grid, and telemetry bar.
 */
export function PageHeader({
  badge,
  title,
  subtitle,
  actions,
  className,
  sectorCode = 'SYS // MODULE_ACTIVE',
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        'group relative mb-8 overflow-hidden rounded-2xl border border-border/80 bg-card/75 p-6 backdrop-blur-xl dark:border-[#397BFF]/25 dark:bg-[#0D1322]/90 sm:p-8',
        className
      )}
    >
      <HudBrackets color="cyan" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid-architectural opacity-45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#00D4FF]/70 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#397BFF]/15 blur-3xl"
      />

      <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="max-w-2xl space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {badge}
            <span className="hidden font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#00D4FF]/80 sm:inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00D4FF] animate-pulse" />
              {sectorCode}
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </div>
  );
}
