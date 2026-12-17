/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: {
      center: true,
      padding: {
        DEFAULT: '1rem',
        sm: '1.5rem',
        lg: '2rem',
        xl: '2.5rem',
      },
      screens: {
        '2xl': '1380px',
      },
    },
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        'border-strong': 'hsl(var(--border-strong))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        surface: {
          DEFAULT: 'hsl(var(--card))',
          secondary: 'hsl(var(--surface-secondary))',
          hover: 'hsl(var(--surface-hover))',
          elevated: 'hsl(var(--surface-elevated))',
        },
        text: {
          primary: 'hsl(var(--foreground))',
          secondary: 'hsl(var(--text-secondary))',
          muted: 'hsl(var(--text-muted))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          hover: 'hsl(var(--primary-hover))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        success: {
          DEFAULT: 'hsl(var(--success))',
          foreground: 'hsl(var(--success-foreground))',
        },
        warning: {
          DEFAULT: 'hsl(var(--warning))',
          foreground: 'hsl(var(--warning-foreground))',
        },
        info: {
          DEFAULT: 'hsl(var(--info))',
          foreground: 'hsl(var(--info-foreground))',
        },
        violet: {
          DEFAULT: 'hsl(var(--violet))',
          foreground: 'hsl(var(--violet-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        brand: {
          950: '#080B12',
          900: '#101624',
          800: '#151D2D',
          700: '#1E3A8A',
          600: '#397BFF',
          500: '#397BFF',
          400: '#00D4FF',
          300: '#67E8F9',
          100: '#DBEAFE',
          navy: '#080B12',
          slate: '#101624',
          blue: '#397BFF',
          cyan: '#00D4FF',
          surface: '#151D2D',
          canvas: '#080B12',
        },
        tech: {
          bg: '#080B12',
          secondary: '#101624',
          card: '#151D2D',
          blue: '#397BFF',
          cyan: '#00D4FF',
          text: '#FFFFFF',
          muted: '#A5B0C2',
        },
      },
      fontFamily: {
        display: [
          'Space Grotesk',
          'Inter',
          'Noto Sans Tamil',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
        sans: [
          'Inter',
          'Noto Sans Tamil',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        '2xl': '1rem',
        xl: 'calc(var(--radius) + 4px)',
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgba(2, 6, 23, 0.08)',
        card: '0 1px 2px 0 rgba(2, 6, 23, 0.06), 0 8px 24px -4px rgba(2, 6, 23, 0.10)',
        elevated: '0 20px 50px -14px rgba(0, 0, 0, 0.42), 0 6px 18px -6px rgba(0, 0, 0, 0.25)',
        glow: '0 0 0 1px rgba(57, 123, 255, 0.30), 0 10px 30px -6px rgba(57, 123, 255, 0.38)',
        'cyan-glow': '0 0 0 1px rgba(0, 212, 255, 0.28), 0 10px 28px -6px rgba(0, 212, 255, 0.25)',
      },
    },
  },
  plugins: [],
};
