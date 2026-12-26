import type { Config } from "tailwindcss";
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#f7fde8', 100: '#eefbc2', 200: '#ddf68a', 300: '#c6eb4d', 400: '#b2dd26', 500: '#D7F120', 600: '#b8d40f', 700: '#8aa30d', 800: '#5f7012', 900: '#2f3a0b' },
        ink: '#0f1412',
        surface: '#f6f8f7',
        pierre: {
          bg: '#0b0d0c',
          card: '#141816',
          card2: '#191e1c',
          line: '#242a28',
          muted: '#8a9490',
          lime: '#D7F120',
        }
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,31,26,0.04), 0 8px 24px rgba(15,31,26,0.04)',
        soft: '0 8px 30px rgba(15,31,26,0.08)',
      },
      borderRadius: {
        xl2: '1rem',
      }
    },
  },
  plugins: [],
};
export default config;
