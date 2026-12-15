import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { setAppLocale } from '@/i18n';

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const isTamil = i18n.language === 'ta';

  const handleToggle = () => {
    setAppLocale(isTamil ? 'en' : 'ta');
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleToggle}
      className="h-8 gap-1 rounded-full px-2.5 text-xs font-medium sm:h-9 sm:gap-1.5 sm:px-3"
      aria-label="Switch language between English and Tamil"
    >
      <Languages className="h-3.5 w-3.5 text-secondary" />
      <span className="hidden sm:inline">{isTamil ? 'English' : 'தமிழ்'}</span>
      <span className="sm:hidden">{isTamil ? 'EN' : 'தமிழ்'}</span>
    </Button>
  );
}
