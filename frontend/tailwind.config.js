/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        aethrix: {
          void: '#07111F',
          panel: '#101D2E',
          panelHi: '#16273C',
          line: '#1E3550',
          cyan: '#13D6E8',
          mint: '#20C997',
          muted: '#C6D8E9',
          ice: '#F4F8FC',
          amber: '#F4A261',
          rose: '#EF476F',
          violet: '#9B8CFF',
        },
      },
      fontFamily: {
        display: ['"Inter var"', 'Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(19,214,232,0.28), 0 18px 50px -20px rgba(19,214,232,0.45)',
        panel: '0 24px 60px -32px rgba(0,0,0,0.85)',
      },
      keyframes: {
        sweep: { '0%': { transform: 'translateY(-100%)' }, '100%': { transform: 'translateY(400%)' } },
        pulseRing: {
          '0%': { boxShadow: '0 0 0 0 rgba(19,214,232,0.45)' },
          '70%': { boxShadow: '0 0 0 18px rgba(19,214,232,0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(19,214,232,0)' },
        },
        fadeUp: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'none' } },
      },
      animation: {
        sweep: 'sweep 4.5s linear infinite',
        pulseRing: 'pulseRing 2.4s ease-out infinite',
        fadeUp: 'fadeUp .45s ease-out both',
      },
    },
  },
  plugins: [],
}
