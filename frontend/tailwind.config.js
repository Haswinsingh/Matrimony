/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        maroon: {
          50: '#FDF2F5',
          100: '#FCE7ED',
          200: '#F8D0DC',
          300: '#F2A9BF',
          400: '#E57599',
          500: '#C9446E',
          600: '#A3284F',
          700: '#7B1835',
          800: '#64152C',
          900: '#4F1123',
        },
        gold: {
          50: '#FCF9EE',
          100: '#F7EED2',
          200: '#EEDB9E',
          300: '#E3C368',
          400: '#D4AF37',
          500: '#B89222',
          600: '#977219',
          700: '#775616',
        },
        warm: {
          white: '#FFFDF8',
          cream: '#FBF6EB',
          sand: '#F3E9D7',
        },
        charcoal: {
          DEFAULT: '#292524',
          muted: '#57534E',
          light: '#78716C',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Tamil"', 'system-ui', 'sans-serif'],
        serif: ['"Playfair Display"', '"Noto Serif Tamil"', 'Georgia', 'serif'],
        tamil: ['"Noto Sans Tamil"', '"Noto Serif Tamil"', 'sans-serif'],
      },
      boxShadow: {
        card: '0 8px 30px -10px rgba(123, 24, 53, 0.08)',
        gold: '0 8px 25px -6px rgba(212, 175, 55, 0.25)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
};
