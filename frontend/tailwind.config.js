/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['var(--font-syne)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        void: {
          DEFAULT: '#080808',
          raised: '#0c0c0c',
          card: '#101010',
        },
        ink: {
          DEFAULT: '#fafafa',
          muted: '#a1a1aa',
          subtle: '#71717a',
        },
        navy: {
          deep: '#080808',
          rich: '#101010',
          light: '#18181b',
        },
        gold: {
          primary: '#d4d4d8',
          light: '#fafafa',
          dark: '#a1a1aa',
          dim: 'rgba(255, 255, 255, 0.12)',
        },
        gray: {
          100: '#fafafa',
          200: '#e4e4e7',
          300: '#d4d4d8',
          400: '#a1a1aa',
          500: '#71717a',
          600: '#52525b',
          700: '#3f3f46',
          800: '#27272a',
          900: '#18181b',
          elegant: '#e4e4e7',
        },
        cream: '#f4f4f5',
        accent: {
          blue: '#60a5fa',
          'blue-soft': '#93c5fd',
          royal: '#6366f1',
          emerald: '#34d399',
          ruby: '#f87171',
          sapphire: '#60a5fa',
        },
      },
      backgroundImage: {
        'orb-blue':
          'radial-gradient(circle at 40% 40%, rgba(96, 165, 250, 0.16) 0%, rgba(96, 165, 250, 0.04) 45%, transparent 72%)',
        'orb-blue-soft':
          'radial-gradient(circle at center, rgba(147, 197, 253, 0.12) 0%, transparent 68%)',
        'orb-mist':
          'radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.07) 0%, rgba(255, 255, 255, 0.02) 40%, transparent 70%)',
      },
      boxShadow: {
        glass: '0 8px 32px rgba(0, 0, 0, 0.45)',
        'glow-blue': '0 0 60px rgba(96, 165, 250, 0.12)',
      },
      backdropBlur: {
        glass: '16px',
      },
    },
  },
  plugins: [],
};
