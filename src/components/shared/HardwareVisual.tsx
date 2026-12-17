import { useId, useState } from 'react';
import { HudBrackets } from '@/components/shared/TechMotion';
import { cn } from '@/utils/format';

interface HardwareVisualProps {
  visualKey: string;
  label?: string;
  className?: string;
}

export function HardwareVisual({ visualKey, label, className }: HardwareVisualProps) {
  const key = visualKey.replace(/^svg:/, '');
  const uid = useId().replace(/:/g, '');
  const [imgError, setImgError] = useState(false);

  const isRealImageUrl =
    !imgError &&
    /^(https?:\/\/|data:image\/|\/)/i.test(visualKey.trim());

  if (isRealImageUrl) {
    return (
      <div
        className={cn(
          'relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-border/50 bg-slate-100/90 dark:border-[#397BFF]/25 dark:bg-[#080B12]',
          className
        )}
      >
        <HudBrackets color="cyan" className="opacity-75" />
        <div className="pointer-events-none absolute inset-0 bg-grid-architectural opacity-35" />
        <div className="pointer-events-none absolute inset-0 dark:bg-[radial-gradient(circle_at_center,rgba(57,123,255,0.16),transparent_70%)]" />
        <img
          src={visualKey}
          alt={label || 'Product photo'}
          loading="lazy"
          onError={() => setImgError(true)}
          className="relative z-10 h-full w-full object-contain p-3 transition-transform duration-500 ease-out group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-border/50 bg-gradient-to-br from-slate-100/90 via-slate-50 to-blue-50/50 p-6 dark:border-[#397BFF]/25 dark:from-[#080B12] dark:via-[#0D1322] dark:to-[#151D2D]',
        className
      )}
      role="img"
      aria-label={label || key}
    >
      <HudBrackets color="cyan" className="opacity-75" />
      <div className="pointer-events-none absolute inset-0 bg-grid-architectural opacity-40" />
      <div className="pointer-events-none absolute inset-0 bg-dot-matrix opacity-35" />
      <div className="pointer-events-none absolute inset-0 dark:bg-[radial-gradient(circle_at_center,rgba(0,212,255,0.16),transparent_68%)]" />
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#397BFF]/15 blur-2xl transition-transform duration-500 group-hover:scale-125" />
      <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-[#00D4FF]/12 blur-2xl transition-transform duration-500 group-hover:scale-125" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-[#00D4FF]/15 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      {key.startsWith('laptop') && (
        <svg viewBox="0 0 240 160" className="relative z-10 h-full max-h-44 w-full drop-shadow-md" fill="none">
          <defs>
            <linearGradient id={`scr-${uid}`} x1="48" y1="28" x2="192" y2="114" gradientUnits="userSpaceOnUse">
              <stop
                offset="0%"
                stopColor={key === 'laptop-creator' ? '#1E1B4B' : key === 'laptop-business' ? '#0F172A' : '#0B1120'}
              />
              <stop
                offset="100%"
                stopColor={key === 'laptop-creator' ? '#312E81' : key === 'laptop-business' ? '#1E3A8A' : '#1E293B'}
              />
            </linearGradient>
            <linearGradient id={`deck-${uid}`} x1="18" y1="126" x2="222" y2="138" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="50%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
          </defs>
          {/* Ambient ground shadow */}
          <ellipse cx="120" cy="143" rx="88" ry="6" fill="#0B1120" opacity="0.14" />
          {/* Lid chassis */}
          <rect
            x="38"
            y="20"
            width="164"
            height="104"
            rx="9"
            className="fill-slate-900 stroke-slate-700/80 dark:fill-slate-900 dark:stroke-slate-500/80"
            strokeWidth="2"
          />
          {/* Display panel */}
          <rect x="46" y="28" width="148" height="88" rx="4" fill={`url(#scr-${uid})`} />
          {/* Subtle glass reflection */}
          <path d="M46 28H146L96 116H46V28Z" fill="#FFFFFF" opacity="0.04" />
          {/* UI telemetry inside display */}
          <rect x="62" y="42" width="44" height="6" rx="3" fill="#3B82F6" />
          <path
            d="M62 58H132M62 70H174M62 82H148"
            stroke="#06B6D4"
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity="0.78"
          />
          <circle cx="168" cy="46" r="6" stroke="#3B82F6" strokeWidth="2" opacity="0.8" />
          <circle cx="168" cy="46" r="2" fill="#06B6D4" />
          {/* Aluminum unibody base */}
          <path
            d="M20 126H220L209 138C207.5 139.5 205.5 140 203 140H37C34.5 140 32.5 139.5 31 138L20 126Z"
            fill={`url(#deck-${uid})`}
          />
          <rect x="98" y="128" width="44" height="3.5" rx="1.75" fill="#475569" opacity="0.55" />
        </svg>
      )}

      {key === 'desktop-tower' && (
        <svg viewBox="0 0 240 160" className="relative z-10 h-full max-h-44 w-full drop-shadow-md" fill="none">
          <ellipse cx="120" cy="146" rx="58" ry="6" fill="#0B1120" opacity="0.16" />
          <rect
            x="74"
            y="16"
            width="92"
            height="128"
            rx="10"
            className="fill-slate-900 stroke-slate-700"
            strokeWidth="2"
          />
          <rect x="84" y="26" width="72" height="78" rx="6" fill="#0F172A" stroke="#1E293B" strokeWidth="1.5" />
          {/* Dual RGB cooling rings */}
          <circle cx="120" cy="52" r="15" stroke="#06B6D4" strokeWidth="2.5" opacity="0.9" />
          <circle cx="120" cy="52" r="6" fill="#06B6D4" opacity="0.25" />
          <circle cx="120" cy="86" r="12" stroke="#3B82F6" strokeWidth="2.5" opacity="0.9" />
          <circle cx="120" cy="86" r="4.5" fill="#3B82F6" opacity="0.3" />
          <line x1="90" y1="118" x2="150" y2="118" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" />
          <circle cx="146" cy="131" r="3" fill="#10B981" />
          <rect x="88" y="129.5" width="16" height="3" rx="1.5" fill="#475569" />
        </svg>
      )}

      {key.startsWith('printer') && (
        <svg viewBox="0 0 240 160" className="relative z-10 h-full max-h-44 w-full drop-shadow-md" fill="none">
          <ellipse cx="120" cy="142" rx="84" ry="6" fill="#0B1120" opacity="0.14" />
          <rect
            x="64"
            y="20"
            width="112"
            height="30"
            rx="5"
            className="fill-slate-200 stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-600"
            strokeWidth="2"
          />
          <rect
            x="38"
            y="46"
            width="164"
            height="68"
            rx="12"
            className="fill-slate-900 stroke-slate-700"
            strokeWidth="2"
          />
          <rect x="52" y="56" width="136" height="8" rx="4" fill="#1E293B" />
          <rect x="58" y="88" width="124" height="46" rx="5" className="fill-white stroke-slate-300 dark:stroke-slate-600" strokeWidth="2" />
          <path d="M74 102H154M74 112H132M74 122H112" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="178" cy="60" r="4" fill="#06B6D4" />
          <circle cx="164" cy="60" r="3" fill="#10B981" />
        </svg>
      )}

      {key === 'monitor-4k' && (
        <svg viewBox="0 0 240 160" className="relative z-10 h-full max-h-44 w-full drop-shadow-md" fill="none">
          <ellipse cx="120" cy="144" rx="56" ry="5" fill="#0B1120" opacity="0.14" />
          <rect x="30" y="16" width="180" height="100" rx="8" className="fill-slate-900 stroke-slate-700" strokeWidth="2" />
          <rect x="38" y="24" width="164" height="84" rx="3" fill="#0F172A" />
          <path d="M38 24H154L104 108H38V24Z" fill="#FFFFFF" opacity="0.04" />
          <rect x="52" y="38" width="64" height="54" rx="5" stroke="#2563EB" strokeWidth="2" fill="#2563EB" fillOpacity="0.12" />
          <rect x="124" y="38" width="64" height="24" rx="5" stroke="#06B6D4" strokeWidth="2" fill="#06B6D4" fillOpacity="0.1" />
          <rect x="124" y="68" width="64" height="24" rx="5" fill="#2563EB" opacity="0.3" />
          <path d="M112 116H128V135H112V116Z" className="fill-slate-500" />
          <rect x="82" y="135" width="76" height="7" rx="3.5" className="fill-slate-400 dark:fill-slate-600" />
        </svg>
      )}

      {(key === 'component-ssd' || key === 'component-ram') && (
        <svg viewBox="0 0 240 160" className="relative z-10 h-full max-h-44 w-full drop-shadow-md" fill="none">
          <ellipse cx="120" cy="126" rx="82" ry="6" fill="#0B1120" opacity="0.12" />
          <rect x="36" y="50" width="168" height="56" rx="8" className="fill-slate-900 stroke-slate-700" strokeWidth="2" />
          <rect x="50" y="62" width="38" height="30" rx="4" fill="#1E293B" stroke="#06B6D4" strokeWidth="1.5" />
          <rect x="96" y="62" width="38" height="30" rx="4" fill="#1E293B" stroke="#3B82F6" strokeWidth="1.5" />
          <rect x="142" y="62" width="48" height="30" rx="4" fill="#1E293B" stroke="#06B6D4" strokeWidth="1.5" />
          <path d="M46 106H194" stroke="#F59E0B" strokeWidth="4" strokeDasharray="7 4" />
        </svg>
      )}

      {(key === 'component-board' || key === 'component-cpu' || key === 'component-gpu' || key === 'component-hdd') && (
        <svg viewBox="0 0 240 160" className="relative z-10 h-full max-h-44 w-full drop-shadow-md" fill="none">
          <ellipse cx="120" cy="144" rx="68" ry="6" fill="#0B1120" opacity="0.14" />
          <rect x="50" y="22" width="140" height="114" rx="12" className="fill-slate-900 stroke-slate-700" strokeWidth="2" />
          <rect x="86" y="50" width="68" height="58" rx="8" fill="#1E293B" stroke="#3B82F6" strokeWidth="2.5" />
          <circle cx="120" cy="79" r="15" stroke="#06B6D4" strokeWidth="2.5" />
          <circle cx="120" cy="79" r="5" fill="#06B6D4" />
          <path
            d="M64 42H80M64 56H80M160 42H176M160 56H176M64 102H80M160 102H176"
            stroke="#06B6D4"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      )}

      {(key.startsWith('accessory') || key.startsWith('networking')) && (
        <svg viewBox="0 0 240 160" className="relative z-10 h-full max-h-44 w-full drop-shadow-md" fill="none">
          <ellipse cx="120" cy="128" rx="74" ry="6" fill="#0B1120" opacity="0.14" />
          <rect x="46" y="48" width="148" height="66" rx="12" className="fill-slate-900 stroke-slate-700" strokeWidth="2" />
          <path d="M70 84H170" stroke="#3B82F6" strokeWidth="4" strokeLinecap="round" />
          <circle cx="82" cy="68" r="4" fill="#06B6D4" />
          <circle cx="100" cy="68" r="4" fill="#10B981" />
          <circle cx="118" cy="68" r="4" fill="#3B82F6" />
          <rect x="140" y="63" width="32" height="10" rx="4" fill="#1E293B" stroke="#334155" />
        </svg>
      )}
    </div>
  );
}
