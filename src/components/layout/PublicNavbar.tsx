import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LogIn, Menu, Phone, Search, ShoppingCart, UserCircle2, WifiOff, Wrench, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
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
  const location = useLocation();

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
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/80 backdrop-blur-2xl supports-[backdrop-filter]:bg-background/75 dark:border-white/[0.08] dark:bg-[#080B12]/80">
      {/* Top Telemetry Strip */}
      <div className="hidden border-b border-[#397BFF]/20 bg-[#080B12] text-[#A5B0C2] md:block">
        <div className="container flex h-8 items-center justify-between font-mono text-[10px] tracking-wider">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              SYS_ONLINE
            </span>
            <span className="h-3 w-px bg-white/10" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 font-medium text-white">
              <Phone className="h-3 w-3 text-[#00D4FF]" />
              {settings?.phone ?? '+91 44 4812 9400'}
            </span>
            <span className="h-3 w-px bg-white/10" aria-hidden="true" />
            <span>
              {settings ? pick(settings.workingHours) : 'Mon – Sat: 9:30 AM – 8:30 PM'}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/faq" className="transition-colors hover:text-white">
              {t('nav.faq')}
            </Link>
            <span className="h-3 w-px bg-white/10" aria-hidden="true" />
            {isAuthenticated && user ? (
              <div className="flex items-center gap-3">
                <Link
                  to={portalTarget}
                  className="inline-flex items-center gap-1.5 font-medium text-[#00D4FF] transition-colors hover:text-white"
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
                  className="transition-colors hover:text-white"
                >
                  {t('auth.signOut')}
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 font-medium text-[#00D4FF] transition-colors hover:text-white"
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
      <div className="container flex h-16 items-center justify-between gap-2">
        <Link to="/" className="min-w-0 shrink-0 transition-opacity hover:opacity-90" aria-label="SMARTTECH Home">
          <BrandLogo />
        </Link>

        <nav
          className="hidden items-center gap-1 rounded-full border border-border/80 bg-surface-secondary/80 p-1 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#101624]/90 lg:flex"
          aria-label="Primary navigation"
        >
          {navItems.map((item) => {
            const active = item.end
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'relative rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-150',
                    isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )
                }
              >
                {active && (
                  <motion.span
                    layoutId="navbar-active-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full border border-border/70 bg-card shadow-subtle dark:border-white/[0.1] dark:bg-[#151D2D]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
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
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-r from-[#397BFF] to-[#00D4FF] px-1 text-[10px] font-bold text-white shadow-sm">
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
          <Button
            asChild
            size="sm"
            variant="secondary"
            className="hidden rounded-full px-4 shadow-glow sm:inline-flex"
          >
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
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-border/70 bg-card/95 backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#101624]/95 lg:hidden"
          >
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
                        ? 'bg-primary/15 text-primary'
                        : 'text-foreground hover:bg-surface-hover'
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="my-2 flex flex-col gap-2 border-t border-border/70 pt-3 dark:border-white/[0.08]">
                <Link
                  to="/faq"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3.5 py-2 text-sm text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                >
                  {t('nav.faq')}
                </Link>
                <Link
                  to={portalTarget}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3.5 py-2 text-sm font-medium text-[#00D4FF] hover:bg-surface-hover"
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
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
