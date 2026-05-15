import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      colors: {
        /* ── RecRoot primary: dark teal (#1a5272) ── */
        primary: {
          50:  '#f0f7fa',
          100: '#d9eef6',
          200: '#b0d9ed',
          300: '#7abcde',
          400: '#3ea3cc',
          500: '#2188b4',
          600: '#1e6e94',
          700: '#1a5272',
          800: '#12395a',
          900: '#0d2f40',
        },
        /* ── RecRoot brand green (#5aab35) ── */
        brand: {
          50:  '#f4fbf0',
          100: '#d8f0cc',
          200: '#b5e3a0',
          300: '#8ed46a',
          400: '#69c44d',
          500: '#5aab35',
          600: '#448828',
          700: '#34681e',
          800: '#244a15',
          900: '#152c0c',
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
};

export default config;
