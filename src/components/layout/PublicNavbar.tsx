import { useState } from 'react';
import { LogIn, Menu, Phone, Search, ShoppingCart, UserCircle2, WifiOff, Wrench, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { OfflineSyncIndicator } from '@/components/shared/OfflineSyncIndicator';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';
import { getDefaultRouteForRole } from '@/features/auth/rbac';
import { useCart } from '@/hooks/useCart';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLocaleText, useWebsiteSettings } from '@/hooks/usePublicData';
import { cn } from '@/utils/format';

export function PublicNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t } = useTranslation();
  const { data: settings } = useWebsiteSettings();
  const { pick } = useLocaleText();
  const isOnline = useOnlineStatus();
  const { user, isAuthenticated, signOut } = useAuth();
  const { totalCount } = useCart();
  const navigate = useNavigate();

  const portalTarget = user ? getDefaultRouteForRole(user.role) : '/login';

  const navItems = [
    { to: '/', label: t('nav.home'), end: true },
    { to: '/products', label: t('nav.products') },
    { to: '/services', label: t('nav.services') },
    { to: '/track-repair', label: t('nav.trackRepair') },
    { to: '/about', label: t('nav.about') },
    { to: '/contact', label: t('nav.contact') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/85 backdrop-blur-xl supports-[backdrop-filter]:bg-card/80">
      {/* Top Info Strip */}
      <div className="hidden border-b border-brand-900/60 bg-brand-950 text-slate-200 md:block">
        <div className="container flex h-8 items-center justify-between text-[11px]">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-100">
              <Phone className="h-3 w-3 text-brand-400" />
              {settings?.phone ?? '+91 44 4812 9400'}
            </span>
            <span className="h-3 w-px bg-brand-800" aria-hidden="true" />
            <span className="text-slate-300">
              {settings ? pick(settings.workingHours) : 'Mon – Sat: 9:30 AM – 8:30 PM'}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/faq" className="text-slate-300 transition-colors hover:text-white">
              {t('nav.faq')}
            </Link>
            <span className="h-3 w-px bg-brand-800" aria-hidden="true" />
            {isAuthenticated && user ? (
              <div className="flex items-center gap-3">
                <Link
                  to={portalTarget}
                  className="inline-flex items-center gap-1.5 font-medium text-brand-300 transition-colors hover:text-white"
                >
                  <UserCircle2 className="h-3.5 w-3.5" />
                  {user.fullName} ({user.roleName})
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    navigate('/');
                  }}
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  {t('auth.signOut')}
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 font-medium text-brand-300 transition-colors hover:text-white"
              >
                <LogIn className="h-3.5 w-3.5" />
                {t('auth.signInButton')} / {t('nav.portal')}
              </Link>
            )}
          </div>
        </div>
      </div>

      {!isOnline && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 bg-warning px-4 py-1.5 text-xs font-medium text-warning-foreground"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>{t('common.offlineBanner')}</span>
        </div>
      )}

      {/* Main Nav */}
      <div className="container flex h-16 items-center justify-between gap-2 overflow-hidden">
        <Link to="/" className="min-w-0 shrink-0 transition-opacity hover:opacity-90" aria-label="SMARTTECH Home">
          <BrandLogo />
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-border bg-surface-secondary p-1 lg:flex" aria-label="Primary navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3.5 py-1.5 text-sm font-medium transition-all duration-150',
                  isActive
                    ? 'bg-card text-foreground shadow-subtle'
                    : 'text-muted-foreground hover:text-foreground'
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="hidden sm:flex">
            <OfflineSyncIndicator />
          </div>
          <NotificationBell />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative h-9 w-9 sm:h-10 sm:w-10"
            onClick={() => navigate('/cart')}
            aria-label="Shopping cart"
          >
            <ShoppingCart className="h-4 w-4" />
            {totalCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-secondary px-1 text-[10px] font-bold text-secondary-foreground shadow-sm">
                {totalCount}
              </span>
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden sm:inline-flex"
            onClick={() => navigate('/products')}
            aria-label="Search products"
          >
            <Search className="h-4 w-4" />
          </Button>
          <LanguageSwitcher />
          <ThemeToggle />
          <Button asChild size="sm" variant="secondary" className="hidden sm:inline-flex rounded-full px-4">
            <Link to="/book-service">
              <Wrench className="h-3.5 w-3.5" />
              {t('nav.bookService')}
            </Link>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 lg:hidden"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Tablet / Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-border/70 bg-card/95 backdrop-blur-xl lg:hidden">
          <nav className="container flex flex-col gap-1 py-4" aria-label="Mobile menu">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-secondary/10 text-secondary'
                      : 'text-foreground hover:bg-muted/70'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="my-2 flex flex-col gap-2 border-t border-border/70 pt-3">
              <Link
                to="/faq"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3.5 py-2 text-sm text-muted-foreground hover:bg-muted/70 hover:text-foreground"
              >
                {t('nav.faq')}
              </Link>
              <Link
                to={portalTarget}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-secondary hover:bg-muted/70"
              >
                {isAuthenticated && user ? `${user.fullName} (${user.roleName})` : t('auth.signInButton')}
              </Link>
              <div className="flex items-center justify-between px-3.5 py-1.5">
                <span className="text-xs font-medium text-muted-foreground">Sync Status</span>
                <OfflineSyncIndicator />
              </div>
              <Button asChild variant="secondary" className="mt-1 w-full">
                <Link to="/book-service" onClick={() => setMobileMenuOpen(false)}>
                  <Wrench className="h-4 w-4" />
                  {t('nav.bookService')}
                </Link>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
