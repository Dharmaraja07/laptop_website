import { useState } from 'react';
import { ArrowRight, Check, Clock, ShieldCheck, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { HardwareVisual } from '@/components/shared/HardwareVisual';
import { HudBrackets, MotionReveal, PageHeader, TiltCard } from '@/components/shared/TechMotion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useLocaleText, useServices } from '@/hooks/usePublicData';
import { formatCurrency } from '@/utils/format';

type ServiceFilter = 'all' | 'laptop' | 'desktop' | 'printer' | 'software' | 'networking' | 'amc';

export function ServicesPage({ initialFilter = 'all' }: { initialFilter?: ServiceFilter }) {
  const { t } = useTranslation();
  const { pick } = useLocaleText();
  const { data: services, isLoading } = useServices();
  const [filter, setFilter] = useState<ServiceFilter>(initialFilter);

  const filterTabs: { id: ServiceFilter; label: string }[] = [
    { id: 'all', label: 'All Services' },
    { id: 'laptop', label: 'Laptop' },
    { id: 'desktop', label: 'Desktop' },
    { id: 'printer', label: 'Printer' },
    { id: 'software', label: 'OS & Data Recovery' },
    { id: 'networking', label: 'Networking' },
    { id: 'amc', label: 'AMC Plans' },
  ];

  const filtered = (services ?? []).filter((srv) =>
    filter === 'all' ? true : srv.deviceType === filter
  );

  return (
    <div className="container py-10 sm:py-14">
      <PageHeader
        badge={<Badge variant="secondary">Certified Diagnostics &amp; Repair Lab</Badge>}
        title={t('services.title')}
        subtitle={t('services.subtitle')}
        actions={
          <Button asChild variant="secondary" className="shrink-0 shadow-glow">
            <Link to="/book-service">
              <Wrench className="h-4 w-4" />
              {t('nav.bookService')}
            </Link>
          </Button>
        }
      />

      {/* Category Filter Pills */}
      <div className="mb-8 flex gap-2 overflow-x-auto pb-2">
        {filterTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-all ${
              filter === tab.id
                ? 'border-[#397BFF] bg-[#397BFF] text-white shadow-glow'
                : 'border-border/80 bg-card text-muted-foreground hover:border-[#397BFF]/40 hover:text-foreground dark:border-white/[0.08] dark:bg-[#101624]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Skeleton key={n} className="h-80 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((service, idx) => {
            const deviceParam =
              service.deviceType === 'laptop' ||
              service.deviceType === 'desktop' ||
              service.deviceType === 'printer' ||
              service.deviceType === 'networking'
                ? service.deviceType
                : 'laptop';

            return (
              <MotionReveal key={service.id} delay={Math.min(idx * 0.05, 0.25)} className="h-full">
                <TiltCard className="h-full" maxTilt={3}>
                  <Card className="group relative flex h-full flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-[#00D4FF]/55 hover:shadow-elevated">
                    <HudBrackets color="cyan" />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] origin-left scale-x-0 bg-gradient-to-r from-[#397BFF] via-[#00D4FF] to-[#397BFF] transition-transform duration-300 group-hover:scale-x-100"
                    />
                    <div className="h-44 p-3 pb-0">
                      <HardwareVisual
                        visualKey={service.imageUrl}
                        label={pick(service.name)}
                        className="transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    </div>

                    <CardContent className="flex flex-1 flex-col justify-between gap-4 p-6">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="outline" className="capitalize">
                            {service.deviceType}
                          </Badge>
                          <Badge variant={service.isAvailable ? 'success' : 'warning'}>
                            {service.isAvailable ? 'Available' : 'Waitlist'}
                          </Badge>
                        </div>

                        <h2 className="font-display text-lg font-semibold text-foreground transition-colors group-hover:text-[#00D4FF]">
                          {pick(service.name)}
                        </h2>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {pick(service.description)}
                        </p>

                        <ul className="space-y-1.5 pt-1">
                          {service.highlights.map((hl, hlIdx) => (
                            <li
                              key={hlIdx}
                              className="flex items-start gap-2 text-xs text-muted-foreground"
                            >
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                              <span>{pick(hl)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-3.5 border-t border-border/70 pt-4 dark:border-white/[0.08]">
                        <div className="grid grid-cols-2 gap-3 rounded-xl border border-border/60 bg-surface-secondary/80 p-3 text-xs dark:border-white/[0.06] dark:bg-[#101624]">
                          <div>
                            <span className="text-muted-foreground">{t('common.estimatedPrice')}</span>
                            <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                              {formatCurrency(service.priceMin)}
                              {service.priceMax ? ` – ${formatCurrency(service.priceMax)}` : '+'}
                            </p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">{t('common.estimatedTime')}</span>
                            <p className="mt-0.5 flex items-center gap-1 font-semibold text-foreground">
                              <Clock className="h-3.5 w-3.5 text-[#00D4FF]" />
                              {pick(service.estimatedDuration)}
                            </p>
                          </div>
                        </div>

                        {service.warrantyDays > 0 && (
                          <div className="flex items-center gap-1.5 text-xs font-medium text-success">
                            <ShieldCheck className="h-4 w-4" />
                            <span>
                              {service.warrantyDays} {t('common.days')} {t('services.warrantyIncluded')}
                            </span>
                          </div>
                        )}

                        <Button asChild variant="secondary" className="w-full justify-between">
                          <Link to={`/book-service?service=${service.slug}&device=${deviceParam}`}>
                            <span>{t('services.bookThisService')}</span>
                            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </TiltCard>
              </MotionReveal>
            );
          })}
        </div>
      )}
    </div>
  );
}
