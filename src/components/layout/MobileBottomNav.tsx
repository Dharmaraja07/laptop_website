import { Home, Package, SearchCheck, Wrench, Settings2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { cn } from '@/utils/format';

export function MobileBottomNav() {
  const { t } = useTranslation();

  const items = [
    { to: '/', label: t('nav.home'), icon: Home, end: true },
    { to: '/products', label: t('nav.products'), icon: Package },
    { to: '/services', label: t('nav.services'), icon: Settings2 },
    { to: '/book-service', label: t('nav.bookService'), icon: Wrench },
    { to: '/track-repair', label: t('nav.trackRepair'), icon: SearchCheck },
  ];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-background/90 backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#080B12]/90 md:hidden"
    >
      <div className="grid h-16 grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors',
                  isActive ? 'text-secondary' : 'text-muted-foreground hover:text-foreground'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 h-0.5 w-8 rounded-full bg-secondary" />
                  )}
                  <Icon className="h-5 w-5" />
                  <span className="max-w-full truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
