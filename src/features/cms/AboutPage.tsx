import { Award, CheckCircle2, Cpu, ShieldCheck, Users, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
      <div className="max-w-3xl space-y-3.5 border-b border-border/70 pb-8">
        <Badge variant="secondary">{settings?.businessName ?? 'SMARTTECH'}</Badge>
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {t('about.title')}
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
          {t('about.subtitle')}
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {settings ? pick(settings.footerText) : ''}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Lab Experience', value: settings?.metrics.yearsExperience ?? '14+ Yrs' },
          { label: 'Devices Serviced', value: settings?.metrics.devicesRepaired ?? '38,400+' },
          { label: 'Enterprise Clients', value: settings?.metrics.enterpriseClients ?? '420+' },
          { label: 'Avg. Turnaround', value: settings?.metrics.avgTurnaround ?? '24 Hrs' },
        ].map((stat) => (
          <Card key={stat.label} className="transition-all hover:-translate-y-0.5 hover:shadow-elevated">
            <CardContent className="p-6">
              <p className="font-display text-3xl font-extrabold tabular-nums text-secondary">
                {stat.value}
              </p>
              <p className="mt-1.5 text-sm font-medium text-muted-foreground">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {capabilities.map((cap) => {
          const Icon = cap.icon;
          return (
            <Card key={cap.title} className="transition-all hover:border-secondary/35 hover:shadow-elevated">
              <CardContent className="flex items-start gap-4 p-6">
                <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary ring-1 ring-secondary/15">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-display text-lg font-semibold text-foreground">{cap.title}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{cap.desc}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="relative overflow-hidden border-brand-800/60 bg-gradient-hero-dark text-slate-100 shadow-elevated">
        <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-brand-600/25 blur-3xl" />
        <CardContent className="relative flex flex-col items-start justify-between gap-6 p-7 sm:flex-row sm:items-center sm:p-10">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-brand-300">
              <CheckCircle2 className="h-4 w-4" />
              Certified Service &amp; Procurement
            </div>
            <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
              Visit Our Service Center or Request a B2B Quote
            </h2>
            <p className="text-sm text-slate-300">{settings ? pick(settings.address) : ''}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="secondary">
              <Link to="/book-service">
                <Wrench className="h-4 w-4" />
                {t('nav.bookService')}
              </Link>
            </Button>
            <Button asChild variant="outline" className="border-slate-600 bg-transparent text-white hover:bg-slate-800">
              <Link to="/contact">{t('nav.contact')}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
