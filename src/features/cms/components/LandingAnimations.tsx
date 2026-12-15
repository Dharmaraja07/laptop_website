import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/utils/format';

const supportsIntersectionObserver = typeof IntersectionObserver !== 'undefined';

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-gradient-to-r from-secondary via-accent to-blue-400 shadow-[0_0_12px_rgba(6,182,212,0.55)]"
    />
  );
}

interface RevealBlockProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

export function RevealBlock({ children, className, delay = 0, y = 24 }: RevealBlockProps) {
  if (!supportsIntersectionObserver) {
    return (
      <motion.div
        initial={{ opacity: 1, y: 0 }}
        animate={{ opacity: 1, y: 0 }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{
        duration: 0.55,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface AnimatedMetricValueProps {
  value: string;
}

export function AnimatedMetricValue({ value }: AnimatedMetricValueProps) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const match = value.match(/^([^\d]*)([\d,]+)(.*)$/);
    if (!match) {
      setDisplay(value);
      return;
    }

    const prefix = match[1] ?? '';
    const numericRaw = match[2].replace(/,/g, '');
    const target = Number.parseInt(numericRaw, 10);
    const suffix = match[3] ?? '';
    const useCommas = match[2].includes(',');

    if (!Number.isFinite(target) || target <= 0) {
      setDisplay(value);
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const duration = 1100;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(target * eased);
      const formatted = useCommas ? current.toLocaleString('en-US') : String(current);
      setDisplay(`${prefix}${formatted}${suffix}`);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <span>{display}</span>;
}

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
}

export function SpotlightCard({ children, className }: SpotlightCardProps) {
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);

  const spotlightBg = useMotionTemplate`radial-gradient(320px circle at ${mouseX}px ${mouseY}px, rgba(37, 99, 235, 0.14), rgba(6, 182, 212, 0.06) 45%, transparent 75%)`;

  return (
    <div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        mouseX.set(e.clientX - rect.left);
        mouseY.set(e.clientY - rect.top);
      }}
      onMouseLeave={() => {
        mouseX.set(-300);
        mouseY.set(-300);
      }}
      className={cn('group relative rounded-2xl', className)}
    >
      <motion.div
        aria-hidden="true"
        style={{ background: spotlightBg }}
        className="pointer-events-none absolute inset-0 z-10 rounded-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      {children}
    </div>
  );
}

const PIPELINE_STAGES = [
  {
    step: '01',
    name: 'Request & Device Intake',
    status: 'Automated Ticket',
    telemetry: 'Serial & condition logged • Instant verification token issued',
    progress: 18,
  },
  {
    step: '04',
    name: 'Chip-Level Diagnosis',
    status: 'Schematic Lab',
    telemetry: 'Thermal imaging + rail oscilloscope probe on ESD Bench #03',
    progress: 42,
  },
  {
    step: '06',
    name: 'Customer Estimate Approval',
    status: 'Zero Surprises',
    telemetry: 'Itemized parts & labor quote sent • Repair waits for your OK',
    progress: 64,
  },
  {
    step: '11',
    name: 'QA Stress Test & Warranty',
    status: 'Up to 90 Days',
    telemetry: '72-point burn-in + thermal benchmark • Digital certificate ready',
    progress: 96,
  },
];

export function HeroLabShowcase() {
  const [activeMode, setActiveMode] = useState<'pipeline' | 'diagnostics'>('pipeline');
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 180, damping: 24 });
  const springY = useSpring(pointerY, { stiffness: 180, damping: 24 });
  const rotateX = useTransform(springY, [-0.5, 0.5], [5, -5]);
  const rotateY = useTransform(springX, [-0.5, 0.5], [-6, 6]);

  useEffect(() => {
    if (isPaused || activeMode !== 'pipeline') return;
    const timer = window.setInterval(() => {
      setActiveStageIdx((prev) => (prev + 1) % PIPELINE_STAGES.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [isPaused, activeMode]);

  const currentStage = PIPELINE_STAGES[activeStageIdx];

  return (
    <motion.div
      ref={cardRef}
      style={{ perspective: 1100 }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        pointerX.set(nx);
        pointerY.set(ny);
        setIsPaused(true);
      }}
      onMouseLeave={() => {
        pointerX.set(0);
        pointerY.set(0);
        setIsPaused(false);
      }}
      className="relative"
    >
      {/* Ambient aura behind interactive showcase */}
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none absolute -inset-3 rounded-[2rem] bg-gradient-to-tr from-secondary/20 via-accent/15 to-blue-500/10 blur-2xl"
      />

      <motion.div style={{ rotateX, rotateY }} className="relative">
        <Card className="relative overflow-hidden border-border/80 bg-card/90 shadow-elevated backdrop-blur-xl">
          {/* Dark Technical Header */}
          <div className="relative overflow-hidden border-b border-brand-800/60 bg-gradient-hero-dark px-5 py-5 text-slate-100">
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-brand-600/30 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-8 left-12 h-24 w-24 rounded-full bg-violet/20 blur-2xl" />

            <div className="relative flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-300">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand-400" />
                </span>
                Live Lab Operations
              </span>

              <div className="flex items-center gap-1.5">
                <span className="rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  ESD Certified
                </span>
              </div>
            </div>

            <div className="relative mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-display text-base font-bold text-white sm:text-lg">
                13-Stage Transparent Service Pipeline
              </p>

              {/* Mode Switcher */}
              <div className="inline-flex self-start rounded-lg border border-white/10 bg-white/5 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setActiveMode('pipeline')}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-all',
                    activeMode === 'pipeline'
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  )}
                >
                  <Layers className="h-3 w-3" />
                  Pipeline
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMode('diagnostics')}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-all',
                    activeMode === 'diagnostics'
                      ? 'bg-brand-400 text-brand-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  )}
                >
                  <Cpu className="h-3 w-3" />
                  Lab Bench
                </button>
              </div>
            </div>
          </div>

          <CardContent className="space-y-3 p-5">
            <AnimatePresence mode="wait">
              {activeMode === 'pipeline' ? (
                <motion.div
                  key="pipeline-view"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-2.5"
                >
                  {PIPELINE_STAGES.map((item, idx) => {
                    const isActive = idx === activeStageIdx;
                    return (
                      <motion.button
                        key={item.step}
                        type="button"
                        onClick={() => setActiveStageIdx(idx)}
                        whileHover={{ x: 3 }}
                        whileTap={{ scale: 0.99 }}
                        className={cn(
                          'relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-xl border px-3.5 py-2.5 text-left transition-all',
                          isActive
                            ? 'border-secondary/50 bg-secondary/[0.08] shadow-subtle'
                            : 'border-border/70 bg-muted/25 hover:border-secondary/30 hover:bg-muted/45'
                        )}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="active-pipeline-pill"
                            className="absolute inset-y-1.5 left-1 w-1 rounded-full bg-gradient-to-b from-secondary to-accent"
                            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                          />
                        )}
                        <div className="flex min-w-0 items-center gap-3 pl-1">
                          <span
                            className={cn(
                              'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold transition-colors',
                              isActive
                                ? 'bg-secondary text-secondary-foreground shadow-sm'
                                : 'bg-secondary/10 text-secondary'
                            )}
                          >
                            {item.step}
                          </span>
                          <span className="truncate text-sm font-medium text-foreground">
                            {item.name}
                          </span>
                        </div>
                        <span
                          className={cn(
                            'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 transition-colors',
                            isActive
                              ? 'bg-secondary/15 text-secondary ring-secondary/30'
                              : 'bg-background/80 text-muted-foreground ring-border/70'
                          )}
                        >
                          {item.status}
                        </span>
                      </motion.button>
                    );
                  })}

                  {/* Live Stage Telemetry Strip */}
                  <div className="rounded-xl border border-border/70 bg-muted/35 p-3">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-secondary">
                        <Activity className="h-3.5 w-3.5" />
                        Stage {currentStage.step} Telemetry
                      </span>
                      <span className="font-mono text-muted-foreground">
                        {currentStage.progress}% Complete
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{currentStage.telemetry}</p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border/60">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-secondary to-accent"
                        animate={{ width: `${currentStage.progress}%` }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="diagnostics-view"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-3"
                >
                  {/* Animated Schematic Visualizer */}
                  <div className="relative overflow-hidden rounded-xl border border-brand-800/60 bg-gradient-hero-dark p-4 text-slate-100">
                    <div className="pointer-events-none absolute inset-0 bg-dot-matrix opacity-25" />
                    <div className="animate-scan-line pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-accent/20 to-transparent" />

                    <svg
                      viewBox="0 0 300 120"
                      className="relative z-10 h-28 w-full"
                      fill="none"
                      aria-hidden="true"
                    >
                      {/* PCB traces */}
                      <path
                        d="M20 35H88L104 52H132M280 35H212L196 52H168M20 85H82L100 68H132M280 85H218L200 68H168"
                        stroke="#1E293B"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <motion.path
                        d="M20 35H88L104 52H132"
                        stroke="#06B6D4"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray="16 14"
                        animate={{ strokeDashoffset: [30, 0] }}
                        transition={{ repeat: Infinity, duration: 1.6, ease: 'linear' }}
                      />
                      <motion.path
                        d="M280 85H218L200 68H168"
                        stroke="#3B82F6"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray="16 14"
                        animate={{ strokeDashoffset: [-30, 0] }}
                        transition={{ repeat: Infinity, duration: 1.8, ease: 'linear' }}
                      />
                      {/* Central BGA Chip */}
                      <rect
                        x="128"
                        y="36"
                        width="44"
                        height="48"
                        rx="8"
                        fill="#0F172A"
                        stroke="#3B82F6"
                        strokeWidth="2"
                      />
                      <motion.circle
                        cx="150"
                        cy="60"
                        r="11"
                        stroke="#06B6D4"
                        strokeWidth="2"
                        animate={{ scale: [0.92, 1.08, 0.92], opacity: [0.65, 1, 0.65] }}
                        transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
                      />
                      <circle cx="150" cy="60" r="4" fill="#06B6D4" />
                      {/* Endpoint Nodes */}
                      <circle cx="20" cy="35" r="4" fill="#06B6D4" />
                      <circle cx="280" cy="35" r="4" fill="#3B82F6" />
                      <circle cx="20" cy="85" r="4" fill="#3B82F6" />
                      <circle cx="280" cy="85" r="4" fill="#06B6D4" />
                    </svg>

                    <div className="relative z-10 mt-2 flex items-center justify-between text-[11px] font-mono text-slate-300">
                      <span className="inline-flex items-center gap-1.5 text-emerald-300">
                        <Zap className="h-3.5 w-3.5" />
                        BGA Rework &amp; Rail Probe Ready
                      </span>
                      <span className="text-accent">0.01mm Precision</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {[
                      { label: 'VRM Power Rail', val: '1.05V Nominal', ok: true },
                      { label: 'Thermal Delta', val: '38°C Optimal', ok: true },
                      { label: 'NVMe Integrity', val: '100% Verified', ok: true },
                      { label: 'Warranty Vault', val: 'Digital Seal', ok: true },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/30 px-3 py-2"
                      >
                        <div>
                          <p className="text-[10px] font-medium text-muted-foreground">
                            {stat.label}
                          </p>
                          <p className="font-mono text-xs font-semibold text-foreground">
                            {stat.val}
                          </p>
                        </div>
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Preserved Interactive Live Ticket Lookup Link */}
            <div className="pt-1">
              <Button
                asChild
                variant="outline"
                className="group h-auto min-h-11 w-full justify-between gap-2 whitespace-normal rounded-xl py-2.5 text-left transition-all hover:border-secondary/50 hover:bg-secondary/5"
              >
                <Link to="/track-repair">
                  <span className="min-w-0 whitespace-normal text-xs sm:text-sm">
                    Try Live Ticket Lookup{' '}
                    <span className="font-mono text-secondary">(SRV-2026-000001)</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-secondary transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}

const TRUST_PILLS = [
  'Lenovo ThinkPad Partner',
  'Apple MacBook Specialist',
  'Dell Precision Workstations',
  'HP EliteBook Enterprise',
  'Epson EcoTank Authorized',
  'Samsung NVMe Gen4',
  'ESD-Safe BGA Chip Lab',
  'GST Verified Billing',
  '90-Day Service Warranty',
  '13-Stage Live Tracking',
];

export function BrandTrustMarquee() {
  return (
    <section
      aria-label="Certified Hardware Partners & Lab Standards"
      className="relative overflow-hidden border-b border-border/70 bg-muted/25 py-3.5"
    >
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-background to-transparent sm:w-28" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-background to-transparent sm:w-28" />

      <div className="flex w-max animate-marquee items-center gap-4">
        {[...TRUST_PILLS, ...TRUST_PILLS].map((pill, index) => (
          <div
            key={`${pill}-${index}`}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border/70 bg-card/85 px-4 py-1.5 text-xs font-medium text-foreground shadow-subtle"
          >
            {index % 2 === 0 ? (
              <ShieldCheck className="h-3.5 w-3.5 text-secondary" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-accent" />
            )}
            <span>{pill}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
