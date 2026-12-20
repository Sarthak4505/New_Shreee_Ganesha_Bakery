/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FFFDF9',
          100: '#FFF8EE',
          200: '#FCEFD9',
          300: '#F7DFBA',
        },
        crust: {
          400: '#E59A3D',
          500: '#C96F1C',
          600: '#A85513',
          700: '#843F0E',
        },
        espresso: {
          700: '#5C3A2B',
          800: '#3D2418',
          900: '#26150E',
        },
        sage: {
          50: '#F1F8F5',
          100: '#DDF0E7',
          600: '#2B7A56',
          700: '#215F42',
        },
      },
      fontFamily: {
        display: ['"Playfair Display"', '"Noto Sans Devanagari"', 'serif'],
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        warm: '0 10px 30px -10px rgba(92, 58, 43, 0.12)',
        'warm-sm': '0 4px 12px -4px rgba(92, 58, 43, 0.08)',
      },
    },
  },
  plugins: [],
};
