import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { useLocaleText, useWebsiteSettings } from '@/hooks/usePublicData';

export function PublicFooter() {
  const { t } = useTranslation();
  const { data: settings } = useWebsiteSettings();
  const { pick } = useLocaleText();

  return (
    <footer className="relative overflow-hidden border-t border-white/[0.08] bg-[#080B12] pb-20 text-white md:pb-0">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#397BFF]/60 to-transparent" />
      <div className="pointer-events-none absolute -top-32 right-0 h-72 w-72 rounded-full bg-[#397BFF]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-[#00D4FF]/10 blur-3xl" />

      <div className="container relative py-14 lg:py-20">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand & Contact */}
          <div className="space-y-5 lg:col-span-4">
            <div className="inline-flex items-center gap-3">
              <BrandLogo compact />
              <div>
                <span className="font-display text-lg font-bold tracking-tight text-white">
                  {settings?.businessName ?? 'SMARTTECH'}
                </span>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#A5B0C2]">
                  Hardware &amp; Chip-Level Lab
                </p>
              </div>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#A5B0C2]">
              {settings ? pick(settings.footerText) : ''}
            </p>
            <div className="space-y-2.5 text-xs text-[#A5B0C2]">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00D4FF]" />
                <span>{settings ? pick(settings.address) : ''}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#00D4FF]" />
                <span>{settings?.phone}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#00D4FF]" />
                <span>{settings?.email}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00D4FF]" />
                <span>{settings ? pick(settings.workingHours) : ''}</span>
              </div>
            </div>
          </div>

          {/* Platform Links */}
          <div className="lg:col-span-2 lg:col-start-6">
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#A5B0C2]">
              {t('footer.quickLinks')}
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link to="/" className="transition-colors hover:text-[#00D4FF]">
                  {t('nav.home')}
                </Link>
              </li>
              <li>
                <Link to="/products" className="transition-colors hover:text-[#00D4FF]">
                  {t('nav.products')}
                </Link>
              </li>
              <li>
                <Link to="/services" className="transition-colors hover:text-[#00D4FF]">
                  {t('nav.services')}
                </Link>
              </li>
              <li>
                <Link to="/book-service" className="transition-colors hover:text-[#00D4FF]">
                  {t('nav.bookService')}
                </Link>
              </li>
              <li>
                <Link to="/track-repair" className="transition-colors hover:text-[#00D4FF]">
                  {t('nav.trackRepair')}
                </Link>
              </li>
              <li>
                <Link to="/track-order" className="transition-colors hover:text-[#00D4FF]">
                  Track Order
                </Link>
              </li>
            </ul>
          </div>

          {/* Hardware & Services */}
          <div className="lg:col-span-3">
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#A5B0C2]">
              {t('footer.divisions')}
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link to="/products?category=laptops" className="transition-colors hover:text-[#00D4FF]">
                  {t('home.divisions.laptops.title')}
                </Link>
              </li>
              <li>
                <Link to="/products?category=desktops" className="transition-colors hover:text-[#00D4FF]">
                  {t('home.divisions.desktops.title')}
                </Link>
              </li>
              <li>
                <Link to="/products?category=printers" className="transition-colors hover:text-[#00D4FF]">
                  {t('home.divisions.printers.title')}
                </Link>
              </li>
              <li>
                <Link to="/products?category=ssds" className="transition-colors hover:text-[#00D4FF]">
                  NVMe SSD &amp; DDR5 Upgrades
                </Link>
              </li>
              <li>
                <Link to="/services" className="transition-colors hover:text-[#00D4FF]">
                  Annual Maintenance (AMC)
                </Link>
              </li>
            </ul>
          </div>

          {/* Support & Legal */}
          <div className="lg:col-span-2">
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#A5B0C2]">
              {t('footer.support')}
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link to="/about" className="transition-colors hover:text-[#00D4FF]">
                  {t('nav.about')}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition-colors hover:text-[#00D4FF]">
                  {t('nav.contact')}
                </Link>
              </li>
              <li>
                <Link to="/faq" className="transition-colors hover:text-[#00D4FF]">
                  {t('nav.faq')}
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="transition-colors hover:text-[#00D4FF]">
                  {t('footer.privacy')}
                </Link>
              </li>
              <li>
                <Link to="/terms" className="transition-colors hover:text-[#00D4FF]">
                  {t('footer.terms')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/[0.08] pt-7 text-xs text-[#A5B0C2] sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} {settings?.businessName ?? 'SMARTTECH'}.{' '}
            {t('footer.rights')}
          </p>
          <span className="rounded-full border border-white/[0.1] bg-[#151D2D] px-3 py-1 font-mono text-[11px] text-slate-200">
            GSTIN: {settings?.gstin ?? '33AABCS1429B1Z5'}
          </span>
        </div>
      </div>
    </footer>
  );
}
