import { motion, useMotionTemplate, useMotionValue } from 'framer-motion';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Cpu,
  HardDrive,
  Laptop,
  MonitorCog,
  Printer,
  Quote,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Star,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { HudBrackets } from '@/components/shared/TechMotion';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AnimatedMetricValue,
  BrandTrustMarquee,
  HeroLabShowcase,
  RevealBlock,
  ScrollProgressBar,
  SpotlightCard,
} from '@/features/cms/components/LandingAnimations';
import { ProductCard } from '@/features/products/ProductCard';
import {
  useLocaleText,
  useProducts,
  useServices,
  useTestimonials,
  useWebsiteBanners,
  useWebsiteSettings,
} from '@/hooks/usePublicData';

const heroContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.04,
    },
  },
};

const heroItemVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
};

export function HomePage() {
  const { t } = useTranslation();
  const { pick } = useLocaleText();
  const { data: settings } = useWebsiteSettings();
  const { data: banners } = useWebsiteBanners();
  const { data: products, isLoading: productsLoading } = useProducts();
  const { data: services } = useServices();
  const { data: testimonials } = useTestimonials();

  const heroMouseX = useMotionValue(-400);
  const heroMouseY = useMotionValue(-400);
  const heroSpotlight = useMotionTemplate`radial-gradient(560px circle at ${heroMouseX}px ${heroMouseY}px, rgba(37, 99, 235, 0.12), rgba(6, 182, 212, 0.06) 40%, transparent 72%)`;

  const heroBanner = banners?.find((b) => b.placement === 'hero');
  const promoBanner = banners?.find((b) => b.placement === 'promo');
  const featuredProducts = products?.filter((p) => p.isFeatured).slice(0, 4) ?? [];
  const offerProducts = products?.filter((p) => p.isOffer).slice(0, 3) ?? [];

  const salesDivisions = [
    {
      index: '01',
      icon: Laptop,
      tag: 'Ultrabooks & Pro',
      accentClass: 'from-blue-500/20 via-secondary/15 to-cyan-500/10',
      title: t('home.divisions.laptops.title'),
      desc: t('home.divisions.laptops.desc'),
      href: '/products?category=laptops',
    },
    {
      index: '02',
      icon: MonitorCog,
      tag: 'CAD & AI Rigs',
      accentClass: 'from-cyan-500/20 via-accent/15 to-blue-500/10',
      title: t('home.divisions.desktops.title'),
      desc: t('home.divisions.desktops.desc'),
      href: '/products?category=desktops',
    },
    {
      index: '03',
      icon: Printer,
      tag: 'Office & POS',
      accentClass: 'from-indigo-500/20 via-secondary/15 to-sky-500/10',
      title: t('home.divisions.printers.title'),
      desc: t('home.divisions.printers.desc'),
      href: '/products?category=printers',
    },
    {
      index: '04',
      icon: HardDrive,
      tag: 'NVMe & DDR5',
      accentClass: 'from-emerald-500/15 via-accent/15 to-secondary/10',
      title: t('home.divisions.accessories.title'),
      desc: t('home.divisions.accessories.desc'),
      href: '/products?category=ssds',
    },
  ];

  const repairDivisions = [
    {
      icon: Laptop,
      badge: 'BGA & Display Lab',
      title: t('home.repairCards.laptop.title'),
      desc: t('home.repairCards.laptop.desc'),
      href: '/book-service?device=laptop',
    },
    {
      icon: Cpu,
      badge: 'Workstation & BIOS',
      title: t('home.repairCards.desktop.title'),
      desc: t('home.repairCards.desktop.desc'),
      href: '/book-service?device=desktop',
    },
    {
      icon: Printer,
      badge: 'Fuser & Printhead',
      title: t('home.repairCards.printer.title'),
      desc: t('home.repairCards.printer.desc'),
      href: '/book-service?device=printer',
    },
  ];

  const whyChooseItems = [
    {
      step: '01',
      icon: CheckCircle2,
      title: t('home.whyItems.diagnostics.title'),
      desc: t('home.whyItems.diagnostics.desc'),
    },
    {
      step: '02',
      icon: ShieldCheck,
      title: t('home.whyItems.parts.title'),
      desc: t('home.whyItems.parts.desc'),
    },
    {
      step: '03',
      icon: SearchCheck,
      title: t('home.whyItems.tracking.title'),
      desc: t('home.whyItems.tracking.desc'),
    },
    {
      step: '04',
      icon: Award,
      title: t('home.whyItems.warranty.title'),
      desc: t('home.whyItems.warranty.desc'),
    },
  ];

  return (
    <div className="flex flex-col">
      <ScrollProgressBar />

      {/* 1. Hero Section */}
      <section
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          heroMouseX.set(e.clientX - rect.left);
          heroMouseY.set(e.clientY - rect.top);
        }}
        onMouseLeave={() => {
          heroMouseX.set(-400);
          heroMouseY.set(-400);
        }}
        className="relative overflow-hidden border-b border-border bg-gradient-hero-light dark:bg-gradient-hero-dark"
      >
        {/* Architectural Grid & Animated Ambient Orbs */}
        <div className="pointer-events-none absolute inset-0 bg-grid-architectural opacity-[0.35] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)]" />
        <div className="pointer-events-none absolute inset-0 surface-hero-glow" />
        <motion.div
          aria-hidden="true"
          style={{ background: heroSpotlight }}
          className="pointer-events-none absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-[#397BFF]/14 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="animate-float-delayed pointer-events-none absolute -bottom-24 right-10 h-80 w-80 rounded-full bg-[#00D4FF]/12 blur-3xl"
        />

        <div className="container relative py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <motion.div
              variants={heroContainerVariants}
              initial="hidden"
              animate="visible"
              className="min-w-0 space-y-6 lg:col-span-7"
            >
              <motion.div variants={heroItemVariants} className="flex flex-wrap items-center gap-2.5">
                <Badge
                  variant="accent"
                  className="gap-2 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] shadow-subtle backdrop-blur-sm"
                >
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00D4FF] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#00D4FF]" />
                  </span>
                  POWER YOUR WORLD. WE FIX IT TOO.
                </Badge>
                {heroBanner?.badge && (
                  <Badge
                    variant="secondary"
                    className="px-3.5 py-1.5 text-xs font-semibold shadow-subtle backdrop-blur-sm"
                  >
                    {pick(heroBanner.badge)}
                  </Badge>
                )}
              </motion.div>

              <motion.h1
                variants={heroItemVariants}
                className="break-words font-display text-[2rem] font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.5rem] lg:leading-[1.04]"
              >
                {heroBanner ? pick(heroBanner.title) : t('home.introTitle')}
              </motion.h1>

              <motion.p
                variants={heroItemVariants}
                className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg"
              >
                {heroBanner ? pick(heroBanner.subtitle) : t('home.introDesc')}
              </motion.p>

              <motion.div variants={heroItemVariants} className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  asChild
                  size="lg"
                  variant="secondary"
                  className="group relative overflow-hidden rounded-xl px-6 shadow-glow transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <Link to={heroBanner?.ctaHref ?? '/products'}>
                    <span
                      aria-hidden="true"
                      className="animate-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                    />
                    <span className="relative">{heroBanner ? pick(heroBanner.ctaLabel) : t('nav.products')}</span>
                    <ArrowRight className="relative h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="group rounded-xl px-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-secondary/40"
                >
                  <Link to={heroBanner?.secondaryCtaHref ?? '/book-service'}>
                    <Wrench className="h-4 w-4 text-secondary transition-transform duration-300 group-hover:-rotate-12" />
                    {heroBanner?.secondaryCtaLabel
                      ? pick(heroBanner.secondaryCtaLabel)
                      : t('nav.bookService')}
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="group rounded-xl px-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/50"
                >
                  <Link to="/track-repair">
                    <SearchCheck className="h-4 w-4 text-secondary transition-transform duration-200 group-hover:scale-110" />
                    {t('nav.trackRepair')}
                  </Link>
                </Button>
              </motion.div>

              {/* Animated Metrics Strip */}
              <motion.div
                variants={heroItemVariants}
                className="grid grid-cols-2 gap-4 border-t border-[#397BFF]/25 pt-7 sm:grid-cols-4"
              >
                <div className="group space-y-0.5 rounded-xl border border-border/60 bg-card/40 p-3 transition-colors hover:border-[#00D4FF]/45 dark:border-[#397BFF]/20 dark:bg-[#0D1322]/75">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#00D4FF]">[LAB_01]</p>
                  <p className="font-display text-xl font-bold tabular-nums text-foreground transition-colors group-hover:text-[#00D4FF] sm:text-2xl">
                    <AnimatedMetricValue value={settings?.metrics.devicesRepaired ?? '38,400+'} />
                  </p>
                  <p className="text-xs font-medium text-muted-foreground">Devices Serviced</p>
                </div>
                <div className="group space-y-0.5 rounded-xl border border-border/60 bg-card/40 p-3 transition-colors hover:border-[#00D4FF]/45 dark:border-[#397BFF]/20 dark:bg-[#0D1322]/75">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#00D4FF]">[ENT_02]</p>
                  <p className="font-display text-xl font-bold tabular-nums text-foreground transition-colors group-hover:text-[#00D4FF] sm:text-2xl">
                    <AnimatedMetricValue value={settings?.metrics.enterpriseClients ?? '420+'} />
                  </p>
                  <p className="text-xs font-medium text-muted-foreground">Business Clients</p>
                </div>
                <div className="group space-y-0.5 rounded-xl border border-border/60 bg-card/40 p-3 transition-colors hover:border-[#00D4FF]/45 dark:border-[#397BFF]/20 dark:bg-[#0D1322]/75">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#00D4FF]">[SLA_03]</p>
                  <p className="font-display text-xl font-bold tabular-nums text-foreground transition-colors group-hover:text-[#00D4FF] sm:text-2xl">
                    <AnimatedMetricValue value={settings?.metrics.avgTurnaround ?? '24 Hrs'} />
                  </p>
                  <p className="text-xs font-medium text-muted-foreground">Avg. Turnaround</p>
                </div>
                <div className="group space-y-0.5 rounded-xl border border-border/60 bg-card/40 p-3 transition-colors hover:border-[#00D4FF]/45 dark:border-[#397BFF]/20 dark:bg-[#0D1322]/75">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#00D4FF]">[EXP_04]</p>
                  <p className="font-display text-xl font-bold tabular-nums text-foreground transition-colors group-hover:text-[#00D4FF] sm:text-2xl">
                    <AnimatedMetricValue value={settings?.metrics.yearsExperience ?? '14+ Yrs'} />
                  </p>
                  <p className="text-xs font-medium text-muted-foreground">Lab Expertise</p>
                </div>
              </motion.div>
            </motion.div>

            {/* Right Interactive 3D-Tilt Service & Lab Console */}
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="min-w-0 lg:col-span-5"
            >
              <HeroLabShowcase />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Scrolling Certified Partners & Lab Standards Strip */}
      <BrandTrustMarquee />

      {/* 2. Business Introduction & 4 Sales Divisions */}
      <section className="container py-16 lg:py-20">
        <RevealBlock>
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl space-y-2.5">
              <Badge variant="outline" className="gap-1.5">
                <Sparkles className="h-3 w-3 text-secondary" />
                {t('home.introBadge')}
              </Badge>
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t('home.salesDivisionsTitle')}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                {t('home.salesDivisionsSubtitle')}
              </p>
            </div>
            <Button asChild variant="outline" className="group shrink-0">
              <Link to="/products">
                {t('common.viewAll')}
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </Button>
          </div>
        </RevealBlock>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {salesDivisions.map((div, idx) => {
            const Icon = div.icon;
            return (
              <RevealBlock key={div.title} delay={idx * 0.08} className="h-full">
                <Link to={div.href} className="group block h-full">
                  <SpotlightCard className="h-full">
                    <Card className="relative h-full overflow-hidden transition-all duration-300 group-hover:-translate-y-1.5 group-hover:border-[#00D4FF]/55 group-hover:shadow-elevated">
                      <HudBrackets color="blue" />
                      {/* Animated Top Gradient Hairline */}
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 bg-gradient-to-r from-[#397BFF] via-[#00D4FF] to-[#397BFF] transition-transform duration-300 group-hover:scale-x-100" />
                      <CardContent className="relative z-20 flex h-full flex-col justify-between gap-5 p-6">
                        <div className="space-y-3.5">
                          <div className="flex items-center justify-between">
                            <div
                              className={`inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${div.accentClass} text-secondary ring-1 ring-secondary/15 transition-all duration-300 group-hover:scale-110 group-hover:rotate-3`}
                            >
                              <Icon className="h-5 w-5" />
                            </div>
                            <span className="rounded-full bg-muted/60 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground transition-colors group-hover:bg-secondary/10 group-hover:text-secondary">
                              {div.index}
                            </span>
                          </div>
                          <div className="space-y-1.5">
                            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-secondary/80">
                              {div.tag}
                            </span>
                            <h3 className="font-display text-lg font-semibold text-foreground transition-colors group-hover:text-secondary">
                              {div.title}
                            </h3>
                          </div>
                          <p className="text-sm leading-relaxed text-muted-foreground">{div.desc}</p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
                          {t('common.learnMore')}
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1.5" />
                        </span>
                      </CardContent>
                    </Card>
                  </SpotlightCard>
                </Link>
              </RevealBlock>
            );
          })}
        </div>
      </section>

      {/* 3. Repair & Service Divisions */}
      <section className="relative overflow-hidden border-y border-border/70 bg-card/60 py-16 lg:py-20">
        <div className="pointer-events-none absolute inset-0 bg-grid-architectural opacity-[0.18]" />
        <div className="container relative">
          <RevealBlock>
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl space-y-2.5">
                <Badge variant="secondary" className="gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-secondary animate-pulse" />
                  ESD-Safe Engineering
                </Badge>
                <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {t('home.repairDivisionsTitle')}
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {t('home.repairDivisionsSubtitle')}
                </p>
              </div>
              <Button asChild variant="secondary" className="group shrink-0">
                <Link to="/services">
                  {services && services.length > 0
                    ? `${t('common.viewAll')} (${services.length})`
                    : t('common.viewAll')}
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </Button>
            </div>
          </RevealBlock>

          {/* Animated Workflow Milestone Ribbon */}
          <RevealBlock delay={0.06}>
            <div className="mb-8 hidden items-center justify-between gap-2 rounded-2xl border border-border/70 bg-background/70 px-5 py-3 backdrop-blur-md md:flex">
              {[
                '01 Ticket Intake',
                '04 Chip Diagnosis',
                '06 Quote Approval',
                '09 Precision Repair',
                '11 72-Hr QA Burn-In',
              ].map((milestone, idx, arr) => (
                <div key={milestone} className="flex flex-1 items-center gap-2 last:flex-none">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2.5 w-2.5 items-center justify-center rounded-full bg-secondary/25">
                      <span className="h-1.5 w-1.5 rounded-full bg-secondary" />
                    </span>
                    <span className="font-mono text-[11px] font-medium text-foreground">
                      {milestone}
                    </span>
                  </div>
                  {idx < arr.length - 1 && (
                    <div className="relative mx-2 h-px flex-1 overflow-hidden bg-border">
                      <motion.div
                        aria-hidden="true"
                        className="h-full w-1/3 bg-gradient-to-r from-transparent via-accent to-transparent"
                        animate={{ x: ['-100%', '300%'] }}
                        transition={{
                          repeat: Infinity,
                          duration: 2.8,
                          delay: idx * 0.45,
                          ease: 'linear',
                        }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </RevealBlock>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {repairDivisions.map((card, idx) => {
              const Icon = card.icon;
              return (
                <RevealBlock key={card.title} delay={idx * 0.09} className="h-full">
                  <SpotlightCard className="h-full">
                    <Card className="group relative flex h-full flex-col justify-between overflow-hidden transition-all duration-300 hover:-translate-y-1.5 hover:border-[#00D4FF]/55 hover:shadow-elevated">
                      <HudBrackets color="cyan" />
                      <div className="pointer-events-none absolute -right-12 -top-12 h-28 w-28 rounded-full bg-[#00D4FF]/10 blur-2xl transition-transform duration-500 group-hover:scale-150" />
                      <CardContent className="relative z-20 flex h-full flex-col justify-between gap-5 p-6">
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-accent/20 to-secondary/15 text-secondary ring-1 ring-accent/25 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                              <Icon className="h-5 w-5" />
                            </div>
                            <Badge variant="success" className="gap-1">
                              <span className="h-1.5 w-1.5 rounded-full bg-success" />
                              90-Day Warranty
                            </Badge>
                          </div>
                          <div>
                            <p className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                              {card.badge}
                            </p>
                            <h3 className="font-display text-lg font-semibold text-foreground transition-colors group-hover:text-secondary">
                              {card.title}
                            </h3>
                          </div>
                          <p className="text-sm leading-relaxed text-muted-foreground">{card.desc}</p>
                        </div>
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="w-full justify-between transition-colors group-hover:border-secondary/40 group-hover:bg-secondary/5"
                        >
                          <Link to={card.href}>
                            <span>{t('common.bookNow')}</span>
                            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                          </Link>
                        </Button>
                      </CardContent>
                    </Card>
                  </SpotlightCard>
                </RevealBlock>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Featured Products */}
      <section className="container py-16 lg:py-20">
        <RevealBlock>
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t('home.featuredTitle')}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                {t('home.featuredSubtitle')}
              </p>
            </div>
            <Button asChild variant="outline" className="group shrink-0">
              <Link to="/products">
                {t('common.viewAll')}
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </Button>
          </div>
        </RevealBlock>

        {productsLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-80 w-full rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((product, idx) => (
              <RevealBlock key={product.id} delay={idx * 0.07} className="h-full">
                <ProductCard product={product} />
              </RevealBlock>
            ))}
          </div>
        )}
      </section>

      {/* 5. Special Offers & Promo Banner */}
      <section className="container pb-16 lg:pb-20">
        {promoBanner && (
          <RevealBlock>
            <div className="relative mb-12 overflow-hidden rounded-3xl border border-white/[0.1] bg-gradient-hero-dark p-7 text-white shadow-elevated sm:p-11">
              <div className="pointer-events-none absolute inset-0 bg-dot-matrix opacity-25" />
              <div className="animate-float-slow pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#397BFF]/25 blur-3xl" />
              <div className="animate-float-delayed pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-[#00D4FF]/15 blur-3xl" />

              {/* Decorative orbital ring */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 top-1/2 hidden h-64 w-64 -translate-y-1/2 rounded-full border border-dashed border-[#00D4FF]/25 lg:block"
              />

              <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
                <div className="max-w-2xl space-y-3">
                  {promoBanner.badge && (
                    <Badge
                      variant="accent"
                      className="gap-1.5"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {pick(promoBanner.badge)}
                    </Badge>
                  )}
                  <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    {pick(promoBanner.title)}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#A5B0C2] sm:text-base">
                    {pick(promoBanner.subtitle)}
                  </p>
                </div>
                <Button
                  asChild
                  size="lg"
                  variant="secondary"
                  className="group relative shrink-0 overflow-hidden rounded-xl px-6 shadow-glow transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <Link to={promoBanner.ctaHref}>
                    <span
                      aria-hidden="true"
                      className="animate-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                    />
                    <span className="relative">{pick(promoBanner.ctaLabel)}</span>
                    <ArrowRight className="relative h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </Button>
              </div>
            </div>
          </RevealBlock>
        )}

        <RevealBlock>
          <div className="mb-7 space-y-1.5">
            <h3 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              {t('home.offersTitle')}
            </h3>
            <p className="text-sm text-muted-foreground">{t('home.offersSubtitle')}</p>
          </div>
        </RevealBlock>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {offerProducts.map((product, idx) => (
            <RevealBlock key={product.id} delay={idx * 0.08} className="h-full">
              <ProductCard product={product} />
            </RevealBlock>
          ))}
        </div>
      </section>

      {/* 6. Why Choose Us */}
      <section className="relative overflow-hidden border-y border-border/70 bg-card/60 py-16 lg:py-20">
        <div className="pointer-events-none absolute inset-0 surface-hero-glow opacity-60" />
        <div className="container relative">
          <RevealBlock>
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <Badge variant="outline" className="mb-3 gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-secondary" />
                Engineered for Reliability
              </Badge>
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t('home.whyTitle')}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
                {t('home.whySubtitle')}
              </p>
            </div>
          </RevealBlock>

          <div className="relative grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {/* Subtle connecting circuit line on desktop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-12 top-11 hidden h-px bg-gradient-to-r from-transparent via-secondary/35 to-transparent lg:block"
            />
            {whyChooseItems.map((item, idx) => {
              const Icon = item.icon;
              return (
                <RevealBlock key={item.title} delay={idx * 0.08} className="h-full">
                  <SpotlightCard className="h-full">
                    <Card className="group relative h-full overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-secondary/40 hover:shadow-elevated">
                      <CardContent className="relative z-20 space-y-3.5 p-6">
                        <div className="flex items-center justify-between">
                          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-secondary/10 text-secondary ring-1 ring-secondary/15 transition-transform duration-300 group-hover:scale-110 group-hover:bg-secondary group-hover:text-secondary-foreground">
                            <Icon className="h-5 w-5" />
                          </div>
                          <span className="font-mono text-xs font-bold text-muted-foreground/50 transition-colors group-hover:text-secondary">
                            {item.step}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-semibold text-foreground">
                          {item.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
                      </CardContent>
                    </Card>
                  </SpotlightCard>
                </RevealBlock>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Customer Testimonials */}
      <section className="container py-16 lg:py-20">
        <RevealBlock>
          <div className="mb-10 max-w-2xl space-y-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t('home.testimonialsTitle')}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t('home.testimonialsSubtitle')}
            </p>
          </div>
        </RevealBlock>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {testimonials?.map((item, idx) => (
            <RevealBlock key={item.id} delay={idx * 0.08} className="h-full">
              <SpotlightCard className="h-full">
                <Card className="group relative flex h-full flex-col justify-between overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-secondary/35 hover:shadow-elevated">
                  <CardContent className="relative z-20 flex h-full flex-col justify-between gap-5 p-6">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-warning">
                          {Array.from({ length: item.rating }).map((_, starIdx) => (
                            <Star
                              key={starIdx}
                              className="h-4 w-4 fill-current transition-transform duration-300 group-hover:scale-110"
                            />
                          ))}
                        </div>
                        <Quote className="h-5 w-5 text-muted-foreground/25 transition-transform duration-300 group-hover:scale-110 group-hover:text-secondary/40" />
                      </div>
                      <p className="text-sm leading-relaxed text-foreground">
                        &ldquo;{pick(item.quote)}&rdquo;
                      </p>
                    </div>
                    <div className="border-t border-border/70 pt-3.5">
                      <p className="font-display text-sm font-semibold text-foreground">
                        {item.customerName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.roleOrCompany} &bull; {item.serviceType}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </SpotlightCard>
            </RevealBlock>
          ))}
        </div>
      </section>

      {/* 8. Service Booking CTA */}
      <section className="container pb-20">
        <RevealBlock>
          <Card className="relative overflow-hidden border-secondary/30 bg-gradient-to-br from-card via-card to-secondary/12 shadow-elevated">
            <div className="animate-float-slow pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-secondary/20 blur-3xl" />
            <div className="animate-float-delayed pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-accent/15 blur-3xl" />
            <CardContent className="relative flex flex-col items-start justify-between gap-6 p-7 sm:p-11 lg:flex-row lg:items-center">
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-[11px] font-semibold text-success">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
                  </span>
                  Service Bench &amp; Procurement Desk Ready
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {t('home.ctaTitle')}
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {t('home.ctaDesc')}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button
                  asChild
                  size="lg"
                  variant="secondary"
                  className="group relative overflow-hidden shadow-glow transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <Link to="/book-service">
                    <span
                      aria-hidden="true"
                      className="animate-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                    />
                    <Wrench className="relative h-4 w-4 transition-transform duration-300 group-hover:-rotate-12" />
                    <span className="relative">{t('home.ctaBook')}</span>
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="transition-transform duration-200 hover:-translate-y-0.5 hover:border-secondary/40"
                >
                  <Link to="/track-repair">{t('home.ctaTrack')}</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </RevealBlock>
      </section>
    </div>
  );
}
