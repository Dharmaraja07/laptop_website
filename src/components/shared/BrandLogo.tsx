import { cn } from '@/utils/format';

interface BrandLogoProps {
  className?: string;
  compact?: boolean;
}

export function BrandLogo({ className, compact = false }: BrandLogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#080B12] via-[#151D2D] to-[#397BFF]/80 shadow-[0_2px_14px_rgba(57,123,255,0.32),inset_0_1px_0_rgba(255,255,255,0.18)] ring-1 ring-white/15">
        <svg
          width="22"
          height="22"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="st-screen-grad" x1="16" y1="16" x2="48" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#00D4FF" />
              <stop offset="100%" stopColor="#397BFF" />
            </linearGradient>
          </defs>
          <path
            d="M14 20C14 16.6863 16.6863 14 20 14H44C47.3137 14 50 16.6863 50 20V38C50 41.3137 47.3137 44 44 44H20C16.6863 44 14 41.3137 14 38V20Z"
            stroke="url(#st-screen-grad)"
            strokeWidth="4"
          />
          <path d="M10 50H54" stroke="#00D4FF" strokeWidth="4.5" strokeLinecap="round" />
          <path
            d="M25 29.5L30 34.5L40 23.5"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-base font-bold tracking-tight text-foreground sm:text-lg">
            SMART<span className="text-gradient-tech">TECH</span>
          </span>
          <span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground sm:block">
            Sales &amp; Service Lab
          </span>
        </div>
      )}
    </div>
  );
}
