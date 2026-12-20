import type { Config } from 'tailwindcss';
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F4F8FC', bone: '#E3EDF7', ink: '#10233B', graphite: '#3E5470', stone: '#5C6E88',
        clay: '#1D68DE', claydark: '#1553B8', sage: '#2F8F6B', night: '#0A1626', line: 'rgba(16,35,59,.13)',
      },
      fontFamily: { display: ['var(--font-display)', 'var(--font-arabic)', 'serif'], sans: ['var(--font-sans)', 'var(--font-arabic)', 'system-ui', 'sans-serif'], mono: ['ui-monospace', 'monospace'] },
      letterSpacing: { wider2: '.18em' },
      keyframes: { rise: { from: { opacity: '0', transform: 'translateY(14px)' }, to: { opacity: '1', transform: 'none' } }, shimmer: { to: { backgroundPosition: '-200% 0' } }, pulseRing: { '0%': { transform: 'scale(.8)', opacity: '.9' }, '100%': { transform: 'scale(2)', opacity: '0' } } },
      animation: { rise: 'rise .7s cubic-bezier(.2,.7,.2,1) both', shimmer: 'shimmer 1.4s linear infinite', ring: 'pulseRing 1.8s ease-out infinite' },
    },
  },
  plugins: [],
} satisfies Config;
