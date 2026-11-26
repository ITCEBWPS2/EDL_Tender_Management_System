/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          maroon: {
            DEFAULT: '#8B0A2B',
            dark: '#6B0720',
            light: '#A50D32',
          },
          gold: {
            DEFAULT: '#F5B700',
            soft: '#FFE08A',
            cream: '#FFF6E5',
          },
        },
      },
    },
  },
}
