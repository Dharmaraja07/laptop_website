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
  Bot,
  Cpu,
  Laptop,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { HudBrackets } from '@/components/shared/TechMotion';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/utils/format';

const supportsIntersectionObserver = typeof IntersectionObserver !== 'undefined';

function isReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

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
      className="fixed inset-x-0 top-0 z-50 h-[2.5px] origin-left bg-gradient-to-r from-[#397BFF] via-[#00D4FF] to-[#397BFF] shadow-[0_0_14px_rgba(0,212,255,0.65)]"
    />
  );
}

interface RevealBlockProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

export function RevealBlock({ children, className, delay = 0, y = 22 }: RevealBlockProps) {
  if (!supportsIntersectionObserver || isReducedMotion()) {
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

    if (isReducedMotion()) {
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

  const spotlightBg = useMotionTemplate`radial-gradient(340px circle at ${mouseX}px ${mouseY}px, rgba(57, 123, 255, 0.18), rgba(0, 212, 255, 0.08) 45%, transparent 75%)`;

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
  const [activeMode, setActiveMode] = useState<'robotic' | 'showcase' | 'pipeline'>('robotic');
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 180, damping: 24 });
  const springY = useSpring(pointerY, { stiffness: 180, damping: 24 });
  const rotateX = useTransform(springY, [-0.5, 0.5], [4.5, -4.5]);
  const rotateY = useTransform(springX, [-0.5, 0.5], [-5.5, 5.5]);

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
      style={{ perspective: 1200 }}
      onMouseMove={(e) => {
        if (isReducedMotion()) return;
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
      {/* Cybernetic ambient field */}
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none absolute -inset-3 rounded-[2rem] bg-gradient-to-tr from-[#397BFF]/25 via-[#00D4FF]/15 to-transparent blur-2xl"
      />

      <motion.div style={{ rotateX, rotateY }} className="relative">
        <Card className="group relative overflow-hidden border-[#397BFF]/30 bg-card/95 shadow-elevated backdrop-blur-2xl dark:border-[#397BFF]/30 dark:bg-[#0B101C]/95">
          <HudBrackets color="cyan" />

          {/* Robotic HUD Header */}
          <div className="relative overflow-hidden border-b border-white/[0.08] bg-gradient-hero-dark px-5 py-4 text-white">
            <div className="pointer-events-none absolute inset-0 bg-grid-architectural opacity-35" />
            <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#397BFF]/25 blur-2xl" />

            <div className="relative flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00D4FF]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00D4FF] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#00D4FF]" />
                </span>
                MECHATRONIC_CORE // v4.2
              </span>

              <span className="rounded-md border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                ARM_SYNC: LOCKED
              </span>
            </div>

            <div className="relative mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-display text-base font-bold tracking-tight text-white sm:text-lg">
                Automated Robotics &amp; Hardware Bay
              </p>

              {/* HUD Mode Switcher */}
              <div className="inline-flex self-start rounded-lg border border-white/15 bg-[#080B12]/70 p-0.5 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => setActiveMode('robotic')}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold uppercase transition-all',
                    activeMode === 'robotic'
                      ? 'bg-[#00D4FF] text-[#080B12] shadow-sm'
                      : 'text-[#A5B0C2] hover:text-white'
                  )}
                >
                  <Bot className="h-3 w-3" />
                  Lab Bot
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMode('showcase')}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold uppercase transition-all',
                    activeMode === 'showcase'
                      ? 'bg-[#397BFF] text-white shadow-sm'
                      : 'text-[#A5B0C2] hover:text-white'
                  )}
                >
                  <Laptop className="h-3 w-3" />
                  Hardware
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMode('pipeline')}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold uppercase transition-all',
                    activeMode === 'pipeline'
                      ? 'bg-[#397BFF] text-white shadow-sm'
                      : 'text-[#A5B0C2] hover:text-white'
                  )}
                >
                  <Layers className="h-3 w-3" />
                  Pipeline
                </button>
              </div>
            </div>
          </div>

          <CardContent className="space-y-3 p-5">
            <AnimatePresence mode="wait">
              {activeMode === 'robotic' ? (
                <motion.div
                  key="robotic-view"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-3"
                >
                  {/* Animated Robotic Arm + Laptop Diagnostic Scanner */}
                  <div className="relative overflow-hidden rounded-2xl border border-[#397BFF]/25 bg-[#080B12] p-4 text-white">
                    <div className="pointer-events-none absolute inset-0 bg-grid-architectural opacity-55" />
                    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_55%_60%,rgba(0,212,255,0.14),transparent_60%)]" />
                    <div className="animate-scan-line pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-transparent via-[#00D4FF]/20 to-transparent" />

                    <div className="relative z-10 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#A5B0C2]">
                      <span className="inline-flex items-center gap-1.5 text-[#00D4FF]">
                        <Cpu className="h-3 w-3" />
                        SERVO_ARM_01 // BGA_PROBE
                      </span>
                      <span>AXIS: 0.01MM</span>
                    </div>

                    <svg
                      viewBox="0 0 360 190"
                      className="relative z-10 mt-1 h-48 w-full"
                      fill="none"
                      aria-label="Animated robotic diagnostic arm scanning laptop hardware"
                    >
                      <defs>
                        <linearGradient id="rob-chassis" x1="60" y1="120" x2="300" y2="170" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#1E293B" />
                          <stop offset="50%" stopColor="#334155" />
                          <stop offset="100%" stopColor="#0F172A" />
                        </linearGradient>
                        <linearGradient id="rob-laser" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#00D4FF" stopOpacity="0.95" />
                          <stop offset="100%" stopColor="#00D4FF" stopOpacity="0.05" />
                        </linearGradient>
                      </defs>

                      {/* Target Diagnostic Platform / Laptop Base */}
                      <ellipse cx="195" cy="172" rx="115" ry="9" fill="#00D4FF" opacity="0.08" />
                      <path
                        d="M92 146H298L312 162C314 164 312 167 308 167H82C78 167 76 164 78 162L92 146Z"
                        fill="url(#rob-chassis)"
                        stroke="#397BFF"
                        strokeOpacity="0.45"
                        strokeWidth="1.5"
                      />
                      {/* Open Laptop Display / Motherboard Schematic */}
                      <path
                        d="M112 72H278L294 144H96L112 72Z"
                        fill="#0D1424"
                        stroke="#397BFF"
                        strokeWidth="1.8"
                      />
                      <rect
                        x="122"
                        y="82"
                        width="146"
                        height="52"
                        rx="4"
                        fill="#080B12"
                        stroke="#00D4FF"
                        strokeOpacity="0.45"
                        strokeWidth="1.2"
                      />

                      {/* PCB & Core Telemetry inside Laptop Screen */}
                      <path
                        d="M134 108H168L178 96H214L224 108H256"
                        stroke="#397BFF"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <motion.path
                        d="M134 108H168L178 96H214L224 108H256"
                        stroke="#00D4FF"
                        strokeWidth="2"
                        strokeDasharray="14 16"
                        animate={{ strokeDashoffset: [30, 0] }}
                        transition={{ repeat: Infinity, duration: 1.4, ease: 'linear' }}
                      />
                      <rect x="182" y="96" width="26" height="24" rx="4" fill="#151D2D" stroke="#00D4FF" strokeWidth="1.5" />
                      <circle cx="195" cy="108" r="4" fill="#00D4FF" />

                      {/* Targeting Reticle Rings */}
                      <motion.circle
                        cx="195"
                        cy="108"
                        r="26"
                        stroke="#00D4FF"
                        strokeWidth="1"
                        strokeDasharray="5 5"
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 12, ease: 'linear' }}
                        style={{ transformOrigin: '195px 108px' }}
                      />

                      {/* Articulated Robotic Arm Base (Left) */}
                      <rect x="28" y="142" width="44" height="22" rx="4" fill="#151D2D" stroke="#397BFF" strokeWidth="1.8" />
                      <rect x="38" y="128" width="24" height="14" rx="3" fill="#1E293B" stroke="#00D4FF" strokeWidth="1.2" />

                      {/* Articulated Shoulder + Forearm + Laser Probe */}
                      <motion.g
                        animate={{ rotate: [-3, 4, -3] }}
                        transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut' }}
                        style={{ transformOrigin: '50px 128px' }}
                      >
                        {/* Lower Arm */}
                        <path
                          d="M46 126L74 52L86 56L58 128Z"
                          fill="#1E293B"
                          stroke="#397BFF"
                          strokeWidth="1.8"
                        />
                        <circle cx="50" cy="126" r="7" fill="#080B12" stroke="#00D4FF" strokeWidth="2" />
                        <circle cx="50" cy="126" r="2.5" fill="#00D4FF" />

                        {/* Elbow & Upper Arm */}
                        <motion.g
                          animate={{ rotate: [4, -5, 4] }}
                          transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut' }}
                          style={{ transformOrigin: '80px 54px' }}
                        >
                          <path
                            d="M78 48L178 36L180 48L82 60Z"
                            fill="#151D2D"
                            stroke="#00D4FF"
                            strokeWidth="1.6"
                          />
                          <circle cx="80" cy="54" r="6.5" fill="#080B12" stroke="#397BFF" strokeWidth="2" />
                          <circle cx="80" cy="54" r="2" fill="#FFFFFF" />

                          {/* Wrist & Optical Laser Head */}
                          <rect x="172" y="34" width="22" height="18" rx="4" fill="#1E293B" stroke="#00D4FF" strokeWidth="1.6" />
                          <path d="M179 52H187L185 62H181L179 52Z" fill="#00D4FF" />

                          {/* Scanning Laser Beam */}
                          <motion.polygon
                            points="183,62 158,120 208,120"
                            fill="url(#rob-laser)"
                            animate={{ opacity: [0.35, 0.85, 0.35] }}
                            transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
                          />
                          <motion.line
                            x1="160"
                            y1="120"
                            x2="206"
                            y2="120"
                            stroke="#00D4FF"
                            strokeWidth="2"
                            animate={{ opacity: [0.4, 1, 0.4] }}
                            transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
                          />
                        </motion.g>
                      </motion.g>

                      {/* Right Precision Sensor Mast */}
                      <path d="M324 162V78L306 66" stroke="#397BFF" strokeOpacity="0.6" strokeWidth="2" />
                      <circle cx="306" cy="66" r="4" fill="#00D4FF" />
                    </svg>

                    <div className="relative z-10 mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-2.5 font-mono text-[10px] text-[#A5B0C2]">
                      <span className="inline-flex items-center gap-1.5 text-emerald-300">
                        <Zap className="h-3.5 w-3.5 text-[#00D4FF]" />
                        VRM_RAIL: 1.05V • THERMAL: 36°C
                      </span>
                      <span className="text-[#00D4FF]">99.4% DIAG PRECISION</span>
                    </div>
                  </div>

                  {/* Quick Robotic Action Tiles */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <Link
                      to="/products?category=laptops"
                      className="group/tile flex items-center justify-between rounded-xl border border-border/70 bg-surface-secondary/75 px-3.5 py-2.5 transition-all hover:border-[#397BFF]/60 hover:bg-[#397BFF]/10 dark:border-white/[0.08] dark:bg-[#151D2D]/85"
                    >
                      <div>
                        <p className="font-mono text-[10px] uppercase text-[#00D4FF]">UNIT // 01</p>
                        <p className="font-display font-semibold text-foreground">Pro Laptops</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#397BFF] transition-transform group-hover/tile:translate-x-1" />
                    </Link>
                    <Link
                      to="/book-service"
                      className="group/tile flex items-center justify-between rounded-xl border border-border/70 bg-surface-secondary/75 px-3.5 py-2.5 transition-all hover:border-[#00D4FF]/60 hover:bg-[#00D4FF]/10 dark:border-white/[0.08] dark:bg-[#151D2D]/85"
                    >
                      <div>
                        <p className="font-mono text-[10px] uppercase text-[#00D4FF]">LAB // 02</p>
                        <p className="font-display font-semibold text-foreground">Book Repair</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#00D4FF] transition-transform group-hover/tile:translate-x-1" />
                    </Link>
                  </div>
                </motion.div>
              ) : activeMode === 'showcase' ? (
                <motion.div
                  key="showcase-view"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-3"
                >
                  <div className="relative overflow-hidden rounded-2xl border border-[#397BFF]/25 bg-[#080B12] p-5">
                    <div className="pointer-events-none absolute inset-0 bg-dot-matrix opacity-35" />
                    <div className="pointer-events-none absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#397BFF]/25 blur-3xl" />

                    <div className="relative z-10 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#A5B0C2]">
                      <span className="inline-flex items-center gap-1.5 text-white">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#00D4FF]" />
                        CHASSIS // FLAGSHIP
                      </span>
                      <span className="text-[#00D4FF]">SERIAL TRACKED</span>
                    </div>

                    <div className="animate-float-slow relative z-10 my-3 flex h-44 items-center justify-center">
                      <img
                        src="/products/macbook-pro.jpg"
                        alt="Flagship Pro Laptop Showcase"
                        className="max-h-40 w-auto rounded-xl object-contain drop-shadow-[0_20px_30px_rgba(0,0,0,0.8)]"
                      />
                    </div>

                    <div className="relative z-10 grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="rounded-xl border border-white/[0.08] bg-[#151D2D]/90 px-2 py-2">
                        <p className="font-mono text-[10px] text-[#A5B0C2]">SALES</p>
                        <p className="font-mono text-xs font-semibold text-white">Multi-Brand</p>
                      </div>
                      <div className="rounded-xl border border-white/[0.08] bg-[#151D2D]/90 px-2 py-2">
                        <p className="font-mono text-[10px] text-[#A5B0C2]">LAB</p>
                        <p className="font-mono text-xs font-semibold text-[#00D4FF]">Chip-Level</p>
                      </div>
                      <div className="rounded-xl border border-white/[0.08] bg-[#151D2D]/90 px-2 py-2">
                        <p className="font-mono text-[10px] text-[#A5B0C2]">SEAL</p>
                        <p className="font-mono text-xs font-semibold text-emerald-400">Up to 36m</p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (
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
                            ? 'border-[#397BFF]/55 bg-[#397BFF]/12 shadow-subtle'
                            : 'border-border/70 bg-muted/25 hover:border-[#397BFF]/35 hover:bg-muted/45 dark:border-white/[0.07]'
                        )}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="active-pipeline-pill"
                            className="absolute inset-y-1.5 left-1 w-1 rounded-full bg-gradient-to-b from-[#397BFF] to-[#00D4FF]"
                            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                          />
                        )}
                        <div className="flex min-w-0 items-center gap-3 pl-1">
                          <span
                            className={cn(
                              'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold transition-colors',
                              isActive
                                ? 'bg-[#397BFF] text-white shadow-sm'
                                : 'bg-[#397BFF]/15 text-[#397BFF]'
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
                            'shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium ring-1 transition-colors',
                            isActive
                              ? 'bg-[#00D4FF]/15 text-[#00D4FF] ring-[#00D4FF]/35'
                              : 'bg-background/80 text-muted-foreground ring-border/70'
                          )}
                        >
                          {item.status}
                        </span>
                      </motion.button>
                    );
                  })}

                  <div className="rounded-xl border border-border/70 bg-muted/35 p-3 dark:border-white/[0.08] dark:bg-[#151D2D]/80">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#00D4FF]">
                        <Activity className="h-3.5 w-3.5" />
                        STAGE_{currentStage.step} // TELEMETRY
                      </span>
                      <span className="font-mono text-muted-foreground">
                        {currentStage.progress}%
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{currentStage.telemetry}</p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border/60">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-[#397BFF] to-[#00D4FF]"
                        animate={{ width: `${currentStage.progress}%` }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Preserved Interactive Live Ticket Lookup Link */}
            <div className="pt-1">
              <Button
                asChild
                variant="outline"
                className="group h-auto min-h-11 w-full justify-between gap-2 whitespace-normal rounded-xl py-2.5 text-left transition-all hover:border-[#00D4FF]/55 hover:bg-[#397BFF]/10"
              >
                <Link to="/track-repair">
                  <span className="min-w-0 whitespace-normal text-xs sm:text-sm">
                    Try Live Ticket Lookup{' '}
                    <span className="font-mono text-[#00D4FF]">(SRV-2026-000001)</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#00D4FF] transition-transform duration-200 group-hover:translate-x-1" />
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
  'LENOVO_THINKPAD // PARTNER',
  'APPLE_MACBOOK // LAB',
  'DELL_PRECISION // WORKSTATION',
  'HP_ELITEBOOK // ENTERPRISE',
  'EPSON_ECOTANK // AUTHORIZED',
  'SAMSUNG_NVME // GEN4',
  'ESD_BGA // ROBOTIC_REWORK',
  'GST_VERIFIED // BILLING',
  '90_DAY // WARRANTY_SEAL',
  '13_STAGE // LIVE_TRACKING',
];

export function BrandTrustMarquee() {
  return (
    <section
      aria-label="Certified Hardware Partners & Lab Standards"
      className="relative overflow-hidden border-b border-border/70 bg-surface-secondary/70 py-3.5 dark:border-white/[0.08] dark:bg-[#0D1322]/95"
    >
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-background to-transparent sm:w-28" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-background to-transparent sm:w-28" />

      <div className="flex w-max animate-marquee items-center gap-3.5">
        {[...TRUST_PILLS, ...TRUST_PILLS].map((pill, index) => (
          <div
            key={`${pill}-${index}`}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-border/70 bg-card/85 px-3.5 py-1.5 font-mono text-[11px] font-medium tracking-wider text-foreground shadow-subtle dark:border-[#397BFF]/20 dark:bg-[#151D2D]/90"
          >
            {index % 2 === 0 ? (
              <ShieldCheck className="h-3.5 w-3.5 text-[#397BFF]" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-[#00D4FF]" />
            )}
            <span>{pill}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
