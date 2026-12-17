import { Award, CheckCircle2, Cpu, ShieldCheck, Users, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { MotionReveal, PageHeader } from '@/components/shared/TechMotion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AnimatedMetricValue, SpotlightCard } from '@/features/cms/components/LandingAnimations';
import { useLocaleText, useWebsiteSettings } from '@/hooks/usePublicData';

export function AboutPage() {
  const { t } = useTranslation();
  const { pick } = useLocaleText();
  const { data: settings } = useWebsiteSettings();

  const capabilities = [
    {
      icon: Cpu,
      title: 'ESD-Safe Chip-Level Lab',
      desc: 'Equipped with digital microscopes, thermal imaging cameras, BGA rework stations, and ultrasonic PCB cleaners.',
    },
    {
      icon: ShieldCheck,
      title: 'Traceable Genuine Inventory',
      desc: 'Every laptop, desktop, printer, SSD, and replacement part is tracked by SKU, barcode, and manufacturer serial number.',
    },
    {
      icon: Users,
      title: 'Dedicated Enterprise & AMC Desk',
      desc: 'Tailored SLA maintenance contracts, GST procurement, and rapid standby hardware for offices and institutions.',
    },
    {
      icon: Award,
      title: 'Transparent Billing & Warranty',
      desc: 'Itemized estimates prior to repair work, A4 GST invoices, 80mm thermal POS receipts, and digital service warranties.',
    },
  ];

  return (
    <div className="container space-y-12 py-10 sm:py-14">
      <PageHeader
        badge={<Badge variant="secondary">{settings?.businessName ?? 'SMARTTECH'}</Badge>}
        title={t('about.title')}
        subtitle={t('about.subtitle')}
      />

      {settings && (
        <p className="-mt-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {pick(settings.footerText)}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Lab Experience', value: settings?.metrics.yearsExperience ?? '14+ Yrs' },
          { label: 'Devices Serviced', value: settings?.metrics.devicesRepaired ?? '38,400+' },
          { label: 'Enterprise Clients', value: settings?.metrics.enterpriseClients ?? '420+' },
          { label: 'Avg. Turnaround', value: settings?.metrics.avgTurnaround ?? '24 Hrs' },
        ].map((stat, idx) => (
          <MotionReveal key={stat.label} delay={idx * 0.06}>
            <SpotlightCard>
              <Card className="transition-all duration-300 hover:-translate-y-0.5 hover:border-[#397BFF]/45 hover:shadow-elevated">
                <CardContent className="relative z-20 p-6">
                  <p className="font-display text-3xl font-extrabold tabular-nums text-gradient-tech">
                    <AnimatedMetricValue value={stat.value} />
                  </p>
                  <p className="mt-1.5 text-sm font-medium text-muted-foreground">{stat.label}</p>
                </CardContent>
              </Card>
            </SpotlightCard>
          </MotionReveal>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {capabilities.map((cap, idx) => {
          const Icon = cap.icon;
          return (
            <MotionReveal key={cap.title} delay={idx * 0.06} className="h-full">
              <SpotlightCard className="h-full">
                <Card className="h-full transition-all duration-300 hover:border-[#397BFF]/45 hover:shadow-elevated">
                  <CardContent className="relative z-20 flex items-start gap-4 p-6">
                    <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#397BFF]/12 text-[#00D4FF] ring-1 ring-[#397BFF]/25">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="space-y-1.5">
                      <h2 className="font-display text-lg font-semibold text-foreground">{cap.title}</h2>
                      <p className="text-sm leading-relaxed text-muted-foreground">{cap.desc}</p>
                    </div>
                  </CardContent>
                </Card>
              </SpotlightCard>
            </MotionReveal>
          );
        })}
      </div>

      <MotionReveal>
        <Card className="relative overflow-hidden border-white/[0.1] bg-gradient-hero-dark text-white shadow-elevated">
          <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-[#397BFF]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-12 h-48 w-48 rounded-full bg-[#00D4FF]/15 blur-3xl" />
          <CardContent className="relative flex flex-col items-start justify-between gap-6 p-7 sm:flex-row sm:items-center sm:p-10">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#00D4FF]">
                <CheckCircle2 className="h-4 w-4" />
                Certified Service &amp; Procurement
              </div>
              <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
                Visit Our Service Center or Request a B2B Quote
              </h2>
              <p className="text-sm text-[#A5B0C2]">{settings ? pick(settings.address) : ''}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="secondary" className="shadow-glow">
                <Link to="/book-service">
                  <Wrench className="h-4 w-4" />
                  {t('nav.bookService')}
                </Link>
              </Button>
              <Button asChild variant="outline" className="border-white/20 bg-white/[0.04] text-white hover:bg-white/[0.1]">
                <Link to="/contact">{t('nav.contact')}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </MotionReveal>
    </div>
  );
}
