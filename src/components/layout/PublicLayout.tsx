import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { CompareBarAndDialog } from '@/components/shared/CompareModal';
import { PublicAiAssistantWidget } from '@/components/shared/PublicAiAssistantWidget';
import { useLocaleText, useWebsiteSettings } from '@/hooks/usePublicData';

export function PublicLayout() {
  const { data: settings } = useWebsiteSettings();
  const { pick } = useLocaleText();

  useEffect(() => {
    if (!settings) return;
    const title = pick(settings.seoTitle) || settings.businessName;
    const desc = pick(settings.seoDescription);
    if (title) {
      document.title = title;
    }
    if (desc) {
      const meta = document.querySelector('meta[name="description"]');
      if (meta) {
        meta.setAttribute('content', desc);
      }
    }
    if (settings.faviconUrl) {
      const icon = document.querySelector('link[rel="icon"]');
      if (icon) {
        icon.setAttribute('href', settings.faviconUrl);
      }
    }
  }, [settings, pick]);
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-secondary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-secondary-foreground"
      >
        Skip to main content
      </a>
      <PublicNavbar />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <CompareBarAndDialog />
      <PublicAiAssistantWidget />
      <PublicFooter />
      <MobileBottomNav />
    </div>
  );
}
