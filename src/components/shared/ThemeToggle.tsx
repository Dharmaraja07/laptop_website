import { Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/useTheme';

export function ThemeToggle() {
  const { themePreference, toggleTheme } = useTheme();

  const label =
    themePreference === 'light'
      ? 'Theme: Light (click to switch to Dark)'
      : themePreference === 'dark'
        ? 'Theme: Dark (click to switch to System)'
        : 'Theme: System (click to switch to Light)';

  const title =
    themePreference === 'light'
      ? 'Light mode'
      : themePreference === 'dark'
        ? 'Dark mode'
        : 'System theme';

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={label}
      title={title}
    >
      {themePreference === 'dark' ? (
        <Moon className="h-4 w-4 text-primary" />
      ) : themePreference === 'system' ? (
        <Monitor className="h-4 w-4 text-text-secondary" />
      ) : (
        <Sun className="h-4 w-4 text-warning" />
      )}
    </Button>
  );
}
