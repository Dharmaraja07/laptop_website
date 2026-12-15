import {
  FileText,
  Laptop,
  LayoutDashboard,
  LogOut,
  UserCog,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/utils/format';

export function CustomerPortalLayout() {
  const { user, signOut } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const navLinks = [
    { to: '/customer', label: t('portal.overview'), icon: LayoutDashboard, end: true },
    { to: '/customer/profile', label: t('portal.profileAddresses'), icon: UserCog },
    { to: '/customer/devices', label: t('portal.devices'), icon: Laptop },
    { to: '/customer/repairs', label: t('portal.repairsWarranties'), icon: Wrench },
    { to: '/customer/orders', label: t('portal.ordersSupport'), icon: FileText },
  ];

  return (
    <div className="container py-10 sm:py-12">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <Badge variant="secondary">{t('portal.customerBadge')}</Badge>
            {user?.customerCode && (
              <span className="rounded-full border border-border/80 bg-muted/40 px-2.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                {user.customerCode}
              </span>
            )}
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t('portal.welcome')}, {user?.fullName}
          </h1>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={async () => {
            await signOut();
            navigate('/login');
          }}
        >
          <LogOut className="h-4 w-4" />
          {t('auth.signOut')}
        </Button>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Sidebar / Mobile Tabs */}
        <aside className="lg:col-span-3">
          <nav
            aria-label="Customer portal navigation"
            className="flex gap-2 overflow-x-auto pb-2 lg:sticky lg:top-28 lg:flex-col lg:rounded-2xl lg:border lg:border-border/80 lg:bg-card lg:p-2.5 lg:shadow-card"
          >
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all',
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-subtle'
                        : 'border border-border bg-card text-text-secondary hover:bg-surface-hover hover:text-foreground lg:border-transparent lg:bg-transparent'
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0 lg:col-span-9">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
