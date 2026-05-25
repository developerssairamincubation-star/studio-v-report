import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f7ff',
          100: '#e0ecff',
          200: '#bae0ff',
          300: '#7ec9f9',
          400: '#4eb7f2',
          500: '#2563eb',
          600: '#1d4ed8',
          700: '#1e40af',
          800: '#1e3a8a',
          900: '#172554',
        },
        slate: {
          25: '#fafbfc',
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
        surface: {
          DEFAULT: '#ffffff',
          muted: '#f9fafb',
          border: '#e5e7eb',
          elevated: '#f3f4f6',
          ink: '#111827',
          subtle: '#6b7280',
        },
        accent: {
          active: '#0369a1',
          warm: '#d97706',
          danger: '#dc2626',
          success: '#16a34a',
          warning: '#f59e0b',
        },
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        sm: '0 1px 2px 0 rgba(0, 0, 0, 0.06)',
        card: '0 1px 2px 0 rgba(0, 0, 0, 0.06)',
      },
      borderRadius: {
        sm: '0.25rem',
        DEFAULT: '0.375rem',
        md: '0.5rem',
        lg: '0.625rem',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', '"Roboto"', '"Oxygen"', '"Ubuntu"', '"Cantarell"', '"Fira Sans"', '"Droid Sans"', '"Helvetica Neue"', 'sans-serif'],
        mono: ['"SF Mono"', '"Monaco"', '"Cascadia Code"', '"Consolas"', '"Courier New"', 'monospace'],
      },
      fontSize: {
        xs: ['11px', { lineHeight: '16px', letterSpacing: '0.02em' }],
        sm: ['12px', { lineHeight: '18px', letterSpacing: '0.01em' }],
        base: ['13px', { lineHeight: '20px', letterSpacing: '0em' }],
        lg: ['14px', { lineHeight: '22px' }],
        xl: ['16px', { lineHeight: '24px' }],
        '2xl': ['18px', { lineHeight: '28px' }],
        '3xl': ['22px', { lineHeight: '32px' }],
      },
      spacing: {
        0.5: '2px',
        1: '4px',
        1.5: '6px',
        2: '8px',
        2.5: '10px',
        3: '12px',
        3.5: '14px',
        4: '16px',
        5: '20px',
        6: '24px',
        7: '28px',
        8: '32px',
      },
      backgroundImage: {
        'grid-soft':
          'linear-gradient(to right, rgba(226,232,240,0.3) 1px, transparent 1px), linear-gradient(to bottom, rgba(226,232,240,0.3) 1px, transparent 1px)',
      },
    },
  },
  plugins: [],
};

export default config;
