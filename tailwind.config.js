/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0A1F1D',
          900: '#102C29',
          800: '#1A3E39',
          700: '#25514A',
        },
        paper: {
          50: '#F2F6F3',
          100: '#E4EDE8',
          200: '#D3E1DA',
        },
        teal: {
          400: '#3FB6A3',
          500: '#14947F',
          600: '#0F7A6C',
          700: '#0C5F54',
        },
        led: {
          400: '#F6EBD3',
          500: '#E9D6AA',
          600: '#D2B879',
          700: '#8A6A2E',
        },
        gold: {
          400: '#E6BB63',
          500: '#D9A441',
        },
      },
      fontFamily: {
        display: ['Manrope', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
        mono: ['"Space Mono"', 'monospace'],
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        ledFlicker: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.94' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.35s ease-out',
        'led-flicker': 'ledFlicker 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}