import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#ecfdf7', 100: '#d1fae9', 200: '#a7f3d3', 400: '#34c98a', 500: '#18a86f', 600: '#0d8a5a', 700: '#0b6f49', 900: '#0a3d2b' },
        ink: '#0f1f1a',
        surface: '#f6f8f7',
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
