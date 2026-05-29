/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}', './public/index.html'],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#060612',
          secondary: '#0c0c22',
          surface: '#141430',
          elevated: '#1a1a3e'
        },
        accent: {
          primary: '#3b82f6',
          secondary: '#8b5cf6',
          glow: '#22d3ee'
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'sans-serif']
      },
      backdropBlur: {
        glass: '16px'
      }
    }
  },
  plugins: []
}