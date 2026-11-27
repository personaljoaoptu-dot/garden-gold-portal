/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        gold: {
          50: '#FDFBF7',
          100: '#FAF5EA',
          200: '#F3E5C8',
          300: '#EBD4A5',
          400: '#DFC07B',
          500: '#D4AF37', // Gold principal
          600: '#B89326',
          700: '#91721B',
          800: '#6B5414',
          900: '#48380D',
        },
        garden: {
          black: '#121316',
          dark: '#1A1C20',
          charcoal: '#24272D',
          surface: '#FFFFFF',
          muted: '#F8F9FA',
          border: '#E5E7EB',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'gold-sm': '0 2px 8px -2px rgba(212, 175, 55, 0.15)',
        'gold-md': '0 8px 24px -4px rgba(212, 175, 55, 0.20)',
        'card': '0 4px 20px -2px rgba(0, 0, 0, 0.05)',
      }
    },
  },
  plugins: [],
}
